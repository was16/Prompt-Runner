"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/action-result";
import {
  confirmEmailLink,
  requestPasswordReset,
  setPassword,
  signIn,
  signOut,
} from "@/server/auth/auth-service";

type State = ActionResult | null;

export async function signInAction(_state: State, form: FormData): Promise<State> {
  const result = await signIn(form.get("email"), form.get("password"));
  if (result.ok) redirect("/");
  return result;
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect("/login");
}

export async function requestPasswordResetAction(_state: State, form: FormData): Promise<State> {
  return requestPasswordReset(form.get("email"));
}

export async function confirmEmailLinkAction(_state: State, form: FormData): Promise<State> {
  const result = await confirmEmailLink({
    type: form.get("type"),
    token_hash: form.get("token_hash"),
  });
  if (result.ok) redirect("/set-password");
  return result;
}

export async function setPasswordAction(_state: State, form: FormData): Promise<State> {
  const result = await setPassword(form.get("password"), form.get("confirmation"));
  if (result.ok) redirect("/");
  return result;
}
