import { beforeEach, expect, test, vi } from "vitest";

import { LlmError } from "@/server/llm/errors";
import { executeRun } from "@/server/runs/execute-run";

const { state, generate } = vi.hoisted(() => ({
  state: { status: "queued", updates: [] as Record<string, unknown>[] },
  generate: vi.fn(),
}));

vi.mock("@/config/env", () => ({ getEnv: () => ({}) }));
vi.mock("@/server/llm/registry", () => ({ getProvider: () => ({ id: "openai", generate }) }));
vi.mock("@/server/db/admin-client", () => ({
  // A single `runs` row that honors the `status` condition of each update.
  createAdminClient: () => ({
    from: () => ({
      update: (change: Record<string, unknown>) => ({
        eq: () => ({
          eq: (_column: string, expected: string) => {
            const applies = state.status === expected;
            if (applies) {
              state.status = change.status as string;
              state.updates.push(change);
            }
            const run = {
              input: "My private text",
              version: { system_prompt: "S", provider: "openai", model: "gpt-6-luna" },
            };
            const result = { error: null };
            return Object.assign(Promise.resolve(result), {
              select: () => ({ maybeSingle: async () => ({ data: applies ? run : null, error: null }) }),
            });
          },
        }),
      }),
    }),
  }),
}));

const usage = { inputTokens: 1_000_000, outputTokens: 0 };
const deck = { title: "T", slides: [{ title: "S", bullets: ["B"], notes: "" }] };

beforeEach(() => {
  vi.resetAllMocks();
  state.status = "queued";
  state.updates = [];
});

test("saves the result with usage and cost", async () => {
  generate.mockResolvedValue({ json: deck, text: "", usage });
  await executeRun("r1");
  expect(state.updates.at(-1)).toMatchObject({
    status: "done",
    output_json: deck,
    output_text: "T\n\n1. S\n- B",
    tokens_in: 1_000_000,
    cost_estimate: 0.1,
  });
});

test("executes at most once", async () => {
  generate.mockResolvedValue({ json: deck, text: "", usage });
  await Promise.all([executeRun("r1"), executeRun("r1")]);
  expect(generate).toHaveBeenCalledTimes(1);
});

test("a result that arrives after the run expired is dropped", async () => {
  generate.mockImplementation(async () => {
    state.status = "failed";
    return { json: deck, text: "", usage };
  });
  await executeRun("r1");
  expect(state.status).toBe("failed");
  expect(state.updates).toHaveLength(1);
});

test("a failure keeps its code and cost, and the log has no user text", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const cause = new Error("Provider says: My private text");
  generate.mockRejectedValue(new LlmError("timeout", { usage, cause }));
  await executeRun("r1");
  expect(state.updates.at(-1)).toMatchObject({
    status: "failed",
    error: "timeout",
    cost_estimate: 0.1,
  });
  expect(JSON.stringify(log.mock.calls)).not.toContain("private");
});

test("an unexpected error still ends the run", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  generate.mockRejectedValue(new Error("bug"));
  await executeRun("r1");
  expect(state.updates.at(-1)).toMatchObject({ status: "failed", error: "internal" });
});
