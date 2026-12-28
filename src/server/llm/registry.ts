import type { ProviderId } from "@/config/providers";
import { LlmError } from "@/server/llm/errors";
import { createAnthropicProvider } from "@/server/llm/providers/anthropic";
import { createGeminiProvider } from "@/server/llm/providers/gemini";
import { createMockProvider } from "@/server/llm/providers/mock";
import { createOllamaProvider } from "@/server/llm/providers/ollama";
import { createOpenAiProvider } from "@/server/llm/providers/openai";
import type { LlmProvider } from "@/server/llm/types";

function required(value: string | undefined): string {
  // Never falls back to the mock: a fake answer must not pass for a real one.
  if (!value) throw new LlmError("not_configured");
  return value;
}

/** `secret` is the API key, or the address of an Ollama server. */
export function getProvider(id: ProviderId, secret?: string): LlmProvider {
  switch (id) {
    case "mock":
      return createMockProvider();
    case "anthropic":
      return createAnthropicProvider({ apiKey: required(secret) });
    case "openai":
      return createOpenAiProvider({ apiKey: required(secret) });
    case "gemini":
      return createGeminiProvider({ apiKey: required(secret) });
    case "ollama":
      return createOllamaProvider({ baseUrl: required(secret) });
  }
}
