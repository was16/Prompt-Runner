import type { ProviderId } from "@/config/providers";

type ModelPrice = {
  provider: ProviderId;
  model: string;
  /** US dollars per million tokens. */
  input: number;
  output: number;
};

export const PRICES_CHECKED_ON = "2026-12-28";

/**
 * Standard paid prices, without discounts such as caching. Sources:
 * - https://platform.claude.com/docs/en/about-claude/pricing
 * - https://developers.openai.com/api/docs/pricing
 * - https://ai.google.dev/gemini-api/docs/pricing (these two models also have a free tier)
 *
 * Some models cost more above 100,000 input tokens. Our input limits stay far below that.
 */
export const MODEL_PRICES: ModelPrice[] = [
  { provider: "anthropic", model: "claude-sonnet-5-6", input: 2, output: 10 },
  { provider: "anthropic", model: "claude-haiku-5-5", input: 0.1, output: 0.5 },
  { provider: "openai", model: "gpt-6.2-sol", input: 2, output: 10 },
  { provider: "openai", model: "gpt-6-luna", input: 0.1, output: 0.5 },
  { provider: "gemini", model: "gemini-helium", input: 1.5, output: 7.5 },
  { provider: "gemini", model: "gemini-4-hydrogen", input: 1.5, output: 7.5 },
];

/** These run on our own machines or not at all. */
export const FREE_PROVIDERS: ProviderId[] = ["mock", "ollama"];
