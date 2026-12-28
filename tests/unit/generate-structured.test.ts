import { expect, test, vi } from "vitest";
import { z } from "zod";

import { estimateCost } from "@/server/llm/cost";
import { LlmError, toLlmError } from "@/server/llm/errors";
import { generateStructured } from "@/server/llm/generate-structured";
import { toPortableSchema } from "@/server/llm/json";
import type { LlmProvider, LlmRequest } from "@/server/llm/types";

const schema = z.object({ title: z.string().max(5) });
const usage = { inputTokens: 10, outputTokens: 5 };
const request = {
  model: "m",
  system: "SYSTEM",
  user: "USER",
  maxOutputTokens: 100,
  signal: new AbortController().signal,
};

function answering(...answers: unknown[]) {
  const generate = vi.fn<LlmProvider["generate"]>(async () => {
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return { json: answer, text: "", usage };
  });
  const sent = () => generate.mock.calls.map(([sentRequest]): LlmRequest => sentRequest);
  return { provider: { id: "mock", generate } satisfies LlmProvider, sent };
}

const run = (provider: LlmProvider) => generateStructured(provider, request, { name: "x", schema });

test("returns valid output after one call", async () => {
  const { provider, sent } = answering({ title: "ok" });
  await expect(run(provider)).resolves.toEqual({ data: { title: "ok" }, usage });
  expect(sent()).toHaveLength(1);
});

test("retries once with the problems in the user message, never in the system prompt", async () => {
  const { provider, sent } = answering({ title: "too long" }, { title: "ok" });
  await expect(run(provider)).resolves.toEqual({
    data: { title: "ok" },
    usage: { inputTokens: 20, outputTokens: 10 },
  });
  expect(sent()[1].user).toMatch(/^USER\n\n[\s\S]*- title: /);
  expect(sent().map(({ system }) => system)).toEqual(["SYSTEM", "SYSTEM"]);
});

test("fails after two invalid answers and reports the tokens of both", async () => {
  const { provider, sent } = answering(null, { title: 1 }, { title: "ok" });
  await expect(run(provider)).rejects.toMatchObject({
    code: "invalid_output",
    usage: { inputTokens: 20, outputTokens: 10 },
  });
  expect(sent()).toHaveLength(2);
});

test("does not retry provider errors, and keeps the tokens already spent", async () => {
  const { provider, sent } = answering(null, new LlmError("truncated", { usage }));
  await expect(run(provider)).rejects.toMatchObject({
    code: "truncated",
    usage: { inputTokens: 20, outputTokens: 10 },
  });
  expect(sent()).toHaveLength(2);
});

test("a provider that never answered leaves the usage unknown", async () => {
  const { provider } = answering(new LlmError("unavailable"));
  await expect(run(provider)).rejects.toMatchObject({ code: "unavailable", usage: undefined });
});

test("the schema sent to providers has no length limits", () => {
  const nested = z.object({ items: z.array(z.string().min(1).max(9).describe("text")).max(3) });
  expect(toPortableSchema(nested)).toEqual({
    type: "object",
    properties: { items: { type: "array", items: { type: "string", description: "text" } } },
    required: ["items"],
    additionalProperties: false,
  });
});

test.each([
  [{ status: 401 }, "auth"],
  [{ status: 402 }, "auth"],
  [{ status: 429 }, "rate_limited"],
  [{ status: 429, code: "insufficient_quota" }, "auth"],
  [{ status: 404 }, "bad_request"],
  [{ status: 529 }, "unavailable"],
  [new TypeError("fetch failed"), "unavailable"],
])("maps %j to %s", (error, code) => {
  expect(toLlmError(error, request.signal).code).toBe(code);
});

test("any error after the deadline is a timeout", () => {
  expect(toLlmError(new Error("aborted"), AbortSignal.abort()).code).toBe("timeout");
});

test("cost is computed from the price table, free for local providers, unknown otherwise", () => {
  const million = { inputTokens: 1_000_000, outputTokens: 1_000_000 };
  expect(estimateCost("anthropic", "claude-sonnet-5-6", million)).toBe(12);
  expect(estimateCost("openai", "gpt-6-luna", usage)).toBeCloseTo(0.0000035, 10);
  expect(estimateCost("ollama", "anything", million)).toBe(0);
  expect(estimateCost("openai", "claude-sonnet-5-6", million)).toBeNull();
});
