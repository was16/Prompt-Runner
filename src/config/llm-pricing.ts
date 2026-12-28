import type { ProviderId } from "@/config/providers";

/** How many requests an account may send. Both are shared by everyone who uses the same account. */
type RequestLimits = { perMinute?: number; perDay?: number };

type ModelPrice = {
  provider: ProviderId;
  model: string;
  /** US dollars per million tokens. */
  input: number;
  output: number;
  /** Null when the model has no free tier. An empty object means the limits are not published. */
  freeTier: RequestLimits | null;
  /** The first paid tier. An empty object means the limits are not published. */
  paidTier: RequestLimits;
};

export const PRICES_CHECKED_ON = "2026-12-28";

/**
 * Standard paid prices, without discounts such as caching. Sources:
 * - https://platform.claude.com/docs/en/about-claude/pricing
 * - https://developers.openai.com/api/docs/pricing
 * - https://aistudio.google.com/docs/pricing
 *
 * Some models cost more above 100,000 input tokens. Our input limits stay far below that.
 * Gemini 3.8 and 3.6 Flash carry their price from 2027-01-01; until then they cost half.
 *
 * Limits of Anthropic (Start tier) and OpenAI (Build tier) come from their official pages:
 * - https://platform.claude.com/docs/en/api/rate-limits
 * - https://developers.openai.com/api/docs/guides/rate-limits
 *
 * Google shows limits only inside each account, at https://aistudio.google.com/rate-limit.
 * The Gemini numbers are third-party readings and may differ from yours:
 * - https://www.aifreeapi.com/en/posts/gemini-api-rate-limits-per-tier
 *
 * The first model of each provider is the default of the connection test, so a cheap one leads.
 */
export const MODEL_PRICES: ModelPrice[] = [
  { provider: "anthropic", model: "claude-haiku-5-5", input: 0.1, output: 0.5, freeTier: null, paidTier: { perMinute: 4_000 } },
  { provider: "anthropic", model: "claude-sonnet-5-6", input: 2, output: 10, freeTier: null, paidTier: { perMinute: 4_000 } },
  { provider: "openai", model: "gpt-6-luna", input: 0.1, output: 0.5, freeTier: null, paidTier: { perMinute: 5_000 } },
  { provider: "openai", model: "gpt-6.2-sol", input: 2, output: 10, freeTier: null, paidTier: { perMinute: 5_000 } },
  { provider: "gemini", model: "gemini-3.5-flash-lite", input: 0.3, output: 2.5, freeTier: { perMinute: 15, perDay: 500 }, paidTier: { perMinute: 4_000, perDay: 150_000 } },
  { provider: "gemini", model: "gemini-3.1-flash-lite", input: 0.25, output: 1.5, freeTier: { perMinute: 15, perDay: 500 }, paidTier: { perMinute: 4_000, perDay: 150_000 } },
  { provider: "gemini", model: "gemini-3.8-flash", input: 1.5, output: 7.5, freeTier: { perMinute: 5, perDay: 20 }, paidTier: { perMinute: 1_000, perDay: 10_000 } },
  { provider: "gemini", model: "gemini-3.6-flash", input: 1.5, output: 7.5, freeTier: { perMinute: 5, perDay: 20 }, paidTier: {} },
  { provider: "gemini", model: "gemini-helium", input: 1.5, output: 7.5, freeTier: {}, paidTier: {} },
  { provider: "gemini", model: "gemini-4-hydrogen", input: 1.5, output: 7.5, freeTier: {}, paidTier: {} },
  { provider: "gemini", model: "gemini-4-neon", input: 3, output: 15, freeTier: null, paidTier: {} },
  { provider: "gemini", model: "gemini-4-carbon", input: 4, output: 20, freeTier: null, paidTier: {} },
];

/** These run on our own machines or not at all. */
export const FREE_PROVIDERS: ProviderId[] = ["mock", "ollama"];
