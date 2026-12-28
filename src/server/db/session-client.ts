import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getEnv } from "@/config/env";
import { sessionCookieOptions } from "@/server/db/cookie-options";
import type { Database } from "@/server/db/database.types";

/** Acts as the signed-in user: row level security applies. */
export async function createSessionClient() {
  const env = getEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Pages cannot set cookies while rendering. proxy.ts already refreshed the session.
        }
      },
    },
  });
}
