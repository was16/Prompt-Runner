/**
 * Must match the check constraint on prompt_versions.provider.
 * `external` providers receive the user's instructions outside our infrastructure.
 */
export const PROVIDERS = [
  { id: "mock", label: "Mock (no API key)", external: false },
  { id: "anthropic", label: "Anthropic", external: true },
  { id: "openai", label: "OpenAI", external: true },
  { id: "gemini", label: "Google Gemini", external: true },
  { id: "ollama", label: "Ollama (self-hosted)", external: false },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]["id"];

export const PROVIDER_IDS = PROVIDERS.map((provider) => provider.id);
