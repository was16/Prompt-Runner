/** Must match the check constraint on integrations.id. */
export const INTEGRATIONS = [
  { id: "anthropic", label: "Anthropic", secret: "key" },
  { id: "openai", label: "OpenAI", secret: "key" },
  { id: "gemini", label: "Google Gemini", secret: "key" },
  { id: "ollama", label: "Ollama (self-hosted)", secret: "address" },
  { id: "resend", label: "Resend (email)", secret: "key" },
] as const;

export type IntegrationId = (typeof INTEGRATIONS)[number]["id"];

export const INTEGRATION_IDS = INTEGRATIONS.map((integration) => integration.id);
