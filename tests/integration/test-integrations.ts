import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/server/db/database.types";

/** Points the app at the fake servers. Every hint ends with "test"; see global-setup.ts. */
export async function saveTestIntegrations(service: SupabaseClient<Database>, ollamaUrl: string) {
  const address = `${ollamaUrl}/test`;
  const shared = { p_updated_by: "00000000-0000-4000-8000-000000000001" };
  await service
    .rpc("save_integration", {
      ...shared,
      p_id: "ollama",
      p_secret: address,
      p_hint: address,
      p_sender: null as unknown as string,
    })
    .throwOnError();
  await service
    .rpc("save_integration", {
      ...shared,
      p_id: "resend",
      p_secret: "re_fake_key_for_test",
      p_hint: "…test",
      p_sender: "Prompt Runner <runs@example.com>",
    })
    .throwOnError();
}
