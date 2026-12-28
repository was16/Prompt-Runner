/** Must match the check constraint on prompt_versions.provider. */
export const PROVIDERS = [
  { id: "mock", label: "Mock (no API key)" },
  { id: "anthropic", label: "Anthropic" },
  { id: "openai", label: "OpenAI" },
  { id: "mistral", label: "Mistral" },
  { id: "ollama", label: "Ollama (local)" },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]["id"];

export const PROVIDER_IDS = PROVIDERS.map((provider) => provider.id);
