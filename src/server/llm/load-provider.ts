import "server-only";

import type { ProviderId } from "@/config/providers";
import { readIntegration } from "@/server/integrations/read-integration";
import { getProvider } from "@/server/llm/registry";
import type { LlmProvider } from "@/server/llm/types";

/** Reads the key on every call, so a change applies to the next run. */
export async function loadProvider(id: ProviderId): Promise<LlmProvider> {
  const integration = id === "mock" ? null : await readIntegration(id);
  return getProvider(id, integration?.secret);
}
