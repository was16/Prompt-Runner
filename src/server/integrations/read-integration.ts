import "server-only";

import type { IntegrationId } from "@/config/integrations";
import { createAdminClient } from "@/server/db/admin-client";

export type IntegrationSecret = { secret: string; sender: string | null };

/** Returns the decrypted key, for the server's own use. Never pass the result to a page or a log. */
export async function readIntegration(id: IntegrationId): Promise<IntegrationSecret | null> {
  const { data, error } = await createAdminClient().rpc("read_integration", { p_id: id }).maybeSingle();
  if (error) throw new Error(`Could not read the ${id} settings: ${error.code}`);
  return data;
}
