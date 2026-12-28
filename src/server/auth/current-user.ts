import "server-only";

import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { createSessionClient } from "@/server/db/session-client";

export type CurrentUser = { id: string; email: string; role: "admin" | "user" };

/**
 * Asks Supabase and reads the role from the database, so a deleted user or a changed role
 * takes effect on the next request. Cached for the duration of one request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSessionClient();

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) {
    // An outage must not look like a sign-out.
    if (isAuthRetryableFetchError(authError)) throw authError;
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("user_id, email, role")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (profileError) throw new Error(`Could not load the profile: ${profileError.message}`);
  if (!profile) return null;

  return {
    id: profile.user_id,
    email: profile.email,
    role: profile.role === "admin" ? "admin" : "user",
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Non-admins get a 404, so the page does not reveal that it exists. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  return user;
}
