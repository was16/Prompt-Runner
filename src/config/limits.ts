export const LIMITS = {
  templateName: 80,
  /** Also checked by the database. */
  templateDescription: 200,
  systemPrompt: 20_000,
  model: 100,
  /** Also set on the `banners` bucket. next.config.ts allows slightly larger request bodies. */
  bannerBytes: 2 * 1024 * 1024,
  apiKey: 500,
  serverAddress: 200,
  sender: 200,
  runInput: 4_000,
  runsPerDay: 20,
  runOutputTokens: 16_000,
} as const;

/**
 * The template page allows its action 300 seconds, the most Vercel's free plan offers.
 * A run gets less, so there is time to save the outcome.
 */
export const RUN_TIMEOUT_MS = 240_000;

/** What delivering a finished answer may add. Together with the run, it must stay below 300 seconds. */
export const BANNER_TIMEOUT_MS = 5_000;
export const UPLOAD_TIMEOUT_MS = 15_000;
/** Per attempt; an email is tried twice. */
export const EMAIL_TIMEOUT_MS = 9_000;

/** A local model may have to load first. The page allows its action 90 seconds. */
export const INTEGRATION_TEST_TIMEOUT_MS = 60_000;

/** A run still unfinished after this long was cut off by a server stop. */
export const RUN_EXPIRES_AFTER_MS = 6 * 60_000;
