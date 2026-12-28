import { FREE_PROVIDERS, MODEL_PRICES } from "@/config/llm-pricing";
import type { LlmUsage } from "@/server/llm/types";

/** US dollars, or null when the price is unknown: an unlisted model must not look free. */
export function estimateCost(provider: string, model: string, usage: LlmUsage): number | null {
  if (FREE_PROVIDERS.some((free) => free === provider)) return 0;
  const price = MODEL_PRICES.find((entry) => entry.provider === provider && entry.model === model);
  if (!price) return null;
  return (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000;
}
