import { describe, expect, test, vi } from "vitest";

import { createAnthropicProvider } from "@/server/llm/providers/anthropic";
import { createGeminiProvider } from "@/server/llm/providers/gemini";
import { createOllamaProvider } from "@/server/llm/providers/ollama";
import { createOpenAiProvider } from "@/server/llm/providers/openai";
import { getProvider } from "@/server/llm/registry";
import type { LlmProvider } from "@/server/llm/types";

// The real SDKs run here; only the network is fake. Response bodies follow the vendors' docs.

const deck = { title: "ok" };
const text = JSON.stringify(deck);
const outputSchema = { type: "object", properties: { title: { type: "string" } } };

type Adapter = {
  create: (fetch: typeof globalThis.fetch) => LlmProvider;
  success: object;
  refused?: object;
  truncated: object;
  /** Where the request carries the system prompt, the user text, the schema and the token limit. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  read: (body: any) => { system: string; user: string; schema: unknown; limit: number };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  extra?: (body: any) => void;
};

const anthropic = (stop_reason: string, answer = text) => ({
  id: "msg_1",
  type: "message",
  role: "assistant",
  model: "m",
  content: answer ? [{ type: "text", text: answer }] : [],
  stop_reason,
  usage: { input_tokens: 10, output_tokens: 5 },
});

const openai = (change: object = {}) => ({
  id: "resp_1",
  object: "response",
  status: "completed",
  incomplete_details: null,
  output: [
    { type: "message", role: "assistant", content: [{ type: "output_text", text, annotations: [] }] },
  ],
  usage: { input_tokens: 10, output_tokens: 5, total_tokens: 15 },
  ...change,
});

const gemini = (change: object = {}) => ({
  id: "int_1",
  status: "completed",
  steps: [{ type: "model_output", content: [{ type: "text", text }] }],
  usage: { total_input_tokens: 10, total_output_tokens: 2, total_thought_tokens: 3 },
  ...change,
});

const ollama = (done_reason: string) => ({
  model: "m",
  message: { role: "assistant", content: text },
  done: true,
  done_reason,
  prompt_eval_count: 10,
  eval_count: 5,
});

const adapters: Record<string, Adapter> = {
  anthropic: {
    create: (fetch) => createAnthropicProvider({ apiKey: "test-key", fetch }),
    success: anthropic("end_turn"),
    refused: anthropic("refusal", ""),
    truncated: anthropic("max_tokens", '{"title": "o'),
    read: (body) => ({
      system: body.system,
      user: body.messages[0].content,
      schema: body.output_config.format.schema,
      limit: body.max_tokens,
    }),
  },
  openai: {
    create: (fetch) => createOpenAiProvider({ apiKey: "test-key", fetch }),
    success: openai(),
    refused: openai({
      output: [{ type: "message", role: "assistant", content: [{ type: "refusal", refusal: "No" }] }],
    }),
    truncated: openai({
      status: "incomplete",
      incomplete_details: { reason: "max_output_tokens" },
    }),
    read: (body) => ({
      system: body.instructions,
      user: body.input,
      schema: body.text.format.schema,
      limit: body.max_output_tokens,
    }),
    extra: (body) => {
      expect(body.store).toBe(false);
      expect(body.text.format).toMatchObject({ type: "json_schema", name: "deck", strict: true });
    },
  },
  gemini: {
    create: (fetch) => createGeminiProvider({ apiKey: "test-key", fetch }),
    success: gemini(),
    refused: gemini({ steps: [] }),
    truncated: gemini({ status: "incomplete" }),
    read: (body) => ({
      system: body.system_instruction,
      user: body.input,
      schema: body.response_format.schema,
      limit: body.generation_config.max_output_tokens,
    }),
    extra: (body) => expect(body.store).toBe(false),
  },
  ollama: {
    create: (fetch) => createOllamaProvider({ baseUrl: "http://ollama.test/", fetch }),
    success: ollama("stop"),
    truncated: ollama("length"),
    read: (body) => ({
      system: body.messages[0].content.split("\n\n")[0],
      user: body.messages[1].content,
      schema: body.format,
      limit: body.options.num_predict,
    }),
    extra: (body) => {
      expect(body.options.num_ctx).toBeGreaterThan(body.options.num_predict);
      expect(body.stream).toBe(false);
    },
  },
};

function replying(status: number, body: object) {
  return vi.fn<typeof fetch>(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        // Tells the Anthropic and OpenAI SDKs not to retry, which keeps the tests fast.
        headers: { "content-type": "application/json", "x-should-retry": "false" },
      }),
  );
}

const generate = (
  provider: LlmProvider,
  signal = new AbortController().signal,
  model = "some-model",
) =>
  provider.generate({
    model,
    system: "SYSTEM",
    user: "USER",
    output: { name: "deck", schema: outputSchema },
    maxOutputTokens: 1_000,
    signal,
  });

async function sentBody(fetchMock: ReturnType<typeof replying>) {
  const [input, init] = fetchMock.mock.calls[0];
  return new Request(input, init).json();
}

test.each([
  ["gemini-helium", "low"],
  ["gemini-3.5-flash-lite", undefined],
  ["gemma-4", undefined],
])("Gemini keeps thinking short: %s", async (model, level) => {
  const fetchMock = replying(200, gemini());
  await generate(createGeminiProvider({ apiKey: "test-key", fetch: fetchMock }), undefined, model);
  expect((await sentBody(fetchMock)).generation_config.thinking_level).toBe(level);
});

test("Gemini reports a usage limit instead of waiting as long as Google asks", async () => {
  const fetchMock = vi.fn<typeof fetch>(
    async () => new Response("{}", { status: 429, headers: { "retry-after": "60" } }),
  );
  const provider = createGeminiProvider({ apiKey: "test-key", fetch: fetchMock });
  await expect(generate(provider)).rejects.toMatchObject({ code: "rate_limited", status: 429 });
  expect(fetchMock).toHaveBeenCalledTimes(3);
}, 10_000);

describe.each(Object.entries(adapters))("%s", (id, adapter) => {
  test("sends the request and reads the answer", async () => {
    const fetchMock = replying(200, adapter.success);
    const provider = adapter.create(fetchMock);
    expect(provider.id).toBe(id);
    await expect(generate(provider)).resolves.toEqual({
      json: deck,
      text,
      usage: { inputTokens: 10, outputTokens: 5 },
    });

    const body = await sentBody(fetchMock);
    expect(body.model).toBe("some-model");
    expect(adapter.read(body)).toEqual({
      system: "SYSTEM",
      user: "USER",
      schema: outputSchema,
      limit: 1_000,
    });
    adapter.extra?.(body);
  });

  test("reports a truncated answer with its tokens", async () => {
    const provider = adapter.create(replying(200, adapter.truncated));
    await expect(generate(provider)).rejects.toMatchObject({
      code: "truncated",
      usage: { inputTokens: 10, outputTokens: 5 },
    });
  });

  test.skipIf(!adapter.refused)("reports a refusal", async () => {
    const provider = adapter.create(replying(200, adapter.refused!));
    await expect(generate(provider)).rejects.toMatchObject({ code: "refused" });
  });

  test.each([
    [401, "auth"],
    [404, "bad_request"],
  ])("HTTP %i becomes %s", async (status, code) => {
    const provider = adapter.create(replying(status, { error: { message: "Provider detail" } }));
    await expect(generate(provider)).rejects.toMatchObject({ code, status });
  });

  test("the deadline becomes a timeout", async () => {
    const hanging = vi.fn<typeof fetch>(
      (input, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
          if (signal?.aborted) reject(signal.reason);
          signal?.addEventListener("abort", () => reject(signal.reason));
        }),
    );
    const provider = adapter.create(hanging);
    await expect(generate(provider, AbortSignal.timeout(50))).rejects.toMatchObject({
      code: "timeout",
    });
  });
});

test("providers without configuration fail instead of falling back to the mock", () => {
  for (const id of ["anthropic", "openai", "gemini", "ollama"] as const) {
    expect(() => getProvider(id)).toThrow(expect.objectContaining({ code: "not_configured" }));
  }
  expect(getProvider("mock").id).toBe("mock");
});
