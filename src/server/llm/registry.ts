import type { Env } from "@/config/env";
import type { ProviderId } from "@/config/providers";
import { LlmError } from "@/server/llm/errors";
import { createAnthropicProvider } from "@/server/llm/providers/anthropic";
import { createGeminiProvider } from "@/server/llm/providers/gemini";
import { createMockProvider } from "@/server/llm/providers/mock";
import { createOllamaProvider } from "@/server/llm/providers/ollama";
import { createOpenAiProvider } from "@/server/llm/providers/openai";
import type { LlmProvider } from "@/server/llm/types";

type ProviderSettings = Pick<
  Env,
  "ANTHROPIC_API_KEY" | "OPENAI_API_KEY" | "GEMINI_API_KEY" | "OLLAMA_BASE_URL"
>;

function required(value: string | undefined): string {
  // Never falls back to the mock: a fake answer must not pass for a real one.
  if (!value) throw new LlmError("not_configured");
  return value;
}

export function getProvider(id: ProviderId, settings: ProviderSettings): LlmProvider {
  switch (id) {
    case "mock":
      return createMockProvider();
    case "anthropic":
      return createAnthropicProvider({ apiKey: required(settings.ANTHROPIC_API_KEY) });
    case "openai":
      return createOpenAiProvider({ apiKey: required(settings.OPENAI_API_KEY) });
    case "gemini":
      return createGeminiProvider({ apiKey: required(settings.GEMINI_API_KEY) });
    case "ollama":
      return createOllamaProvider({ baseUrl: required(settings.OLLAMA_BASE_URL) });
  }
}
