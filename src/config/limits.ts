export const LIMITS = {
  templateName: 80,
  systemPrompt: 20_000,
  model: 100,
  /** Also set on the `banners` bucket. next.config.ts allows slightly larger request bodies. */
  bannerBytes: 2 * 1024 * 1024,
} as const;
