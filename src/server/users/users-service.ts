import "server-only";

import type { ActionResult } from "@/lib/action-result";
import { emailSchema } from "@/server/auth/credentials";
import { requireAdmin } from "@/server/auth/current-user";
import { createAdminClient } from "@/server/db/admin-client";
import { createSessionClient } from "@/server/db/session-client";
import { inviteErrorMessage } from "@/server/users/invite-error";

export type UserSummary = { id: string; email: string; role: string; pending: boolean };

export async function listUsers(): Promise<UserSummary[]> {
  await requireAdmin();

  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id, email, role, confirmed_at")
    .order("created_at")
    .order("email");
  if (error) throw new Error(`Could not list users: ${error.message}`);

  return data.map((profile) => ({
    id: profile.user_id,
    email: profile.email,
    role: profile.role,
    pending: profile.confirmed_at === null,
  }));
}

/** Also used to resend: Supabase sends a new link when the invitation is still pending. */
export async function inviteUser(email: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { error } = await createAdminClient().auth.admin.inviteUserByEmail(parsed.data);
  if (error) {
    console.error("Invitation failed", error.code, error.message);
    return { ok: false, message: inviteErrorMessage(error) };
  }
  return { ok: true, message: `Invitation sent to ${parsed.data}.` };
}
