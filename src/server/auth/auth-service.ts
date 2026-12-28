import "server-only";

import type { ActionResult } from "@/lib/action-result";
import { confirmLinkSchema, emailSchema, newPasswordSchema } from "@/server/auth/credentials";
import { requireUser } from "@/server/auth/current-user";
import { createSessionClient } from "@/server/db/session-client";

export async function signIn(email: unknown, password: unknown): Promise<ActionResult> {
  // One message for every rejected login, so it never reveals which emails have an account.
  const rejected: ActionResult = { ok: false, message: "Wrong email or password." };

  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success || typeof password !== "string" || !password) return rejected;

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsedEmail.data, password });
  if (!error) return { ok: true };

  if (error.status === 429) {
    return { ok: false, message: "Too many attempts. Wait a few minutes and try again." };
  }
  if (!error.status || error.status >= 500) {
    console.error("Sign-in failed", error.code, error.message);
    return { ok: false, message: "Sign-in is unavailable right now. Try again shortly." };
  }
  return rejected;
}

export async function signOut(): Promise<void> {
  const supabase = await createSessionClient();
  await supabase.auth.signOut({ scope: "local" });
}

export async function requestPasswordReset(email: unknown): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data);
  if (error) console.error("Password reset request failed", error.code, error.message);

  // Same answer whether or not the account exists, and whether or not the email was sent.
  return { ok: true, message: "If this email has an account, a reset link is on its way." };
}

/** Consumes the one-time token from an email link and starts a session. */
export async function confirmEmailLink(input: unknown): Promise<ActionResult> {
  const parsed = confirmLinkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "This link is not valid." };

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.verifyOtp(parsed.data);
  if (!error) return { ok: true };

  if (!error.status || error.status >= 500) {
    console.error("Link confirmation failed", error.code, error.message);
    return { ok: false, message: "Something went wrong. Try again shortly." };
  }
  return {
    ok: false,
    message:
      parsed.data.type === "invite"
        ? "This invitation has expired or was already used. Ask an admin to send a new one."
        : "This reset link has expired or was already used. Request a new one.",
  };
}

export async function setPassword(password: unknown, confirmation: unknown): Promise<ActionResult> {
  await requireUser();

  const parsed = newPasswordSchema.safeParse(password);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (parsed.data !== confirmation) return { ok: false, message: "The passwords do not match." };

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (!error) return { ok: true };

  if (error.code === "same_password") {
    return { ok: false, message: "Choose a password different from the current one." };
  }
  if (error.code === "weak_password") {
    return { ok: false, message: "This password is too weak. Choose another one." };
  }
  console.error("Password update failed", error.code, error.message);
  return { ok: false, message: "The password could not be saved. Try again shortly." };
}
