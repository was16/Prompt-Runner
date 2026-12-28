import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/server/db/database.types";

const options = { auth: { persistSession: false, autoRefreshToken: false } };

export const PASSWORD = "integration-test-password";
export const SEED_PASSWORD = "local-dev-password";

/** Bypasses the access rules: only for preparing and inspecting data. */
export const service = createClient<Database>(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  options,
);

export function anonymousClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
}

export async function clientFor(email: string, password: string) {
  const client = anonymousClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

export const uniqueEmail = (label: string) => `${label}-${randomUUID()}@example.com`;

export async function createUser(label: string) {
  const email = uniqueEmail(label);
  const { data, error } = await service.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
  return { id: data.user.id, email };
}

/** The decrypted value, as the server reads it. */
export async function readSecret(id: string) {
  const { data } = await service.rpc("read_integration", { p_id: id }).maybeSingle().throwOnError();
  return data;
}

export async function findProfile(email: string) {
  const { data, error } = await service.from("profiles").select().eq("email", email).maybeSingle();
  if (error) throw error;
  return data;
}

export async function deleteUsers(...emails: string[]) {
  for (const email of emails) {
    const profile = await findProfile(email);
    if (profile) await service.auth.admin.deleteUser(profile.user_id);
  }
}
