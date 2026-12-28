import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getEnv } from "@/config/env";
import type { Database } from "@/server/db/database.types";

/** Bypasses row level security. Check the caller's permission before using it. */
export function createAdminClient() {
  const env = getEnv();
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
