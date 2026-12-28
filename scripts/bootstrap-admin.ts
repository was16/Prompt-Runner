// Invites the first admin of a hosted project. Safe to run again.
// Usage: SUPABASE_URL=... SUPABASE_SECRET_KEY=... npm run admin:bootstrap -- someone@example.com
import { createClient } from "@supabase/supabase-js";

import type { Database } from "../src/server/db/database.types";

const email = process.argv[2]?.trim().toLowerCase();
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey } = process.env;

if (!email?.includes("@") || !url || !secretKey) {
  console.error("Usage: npm run admin:bootstrap -- <email>");
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set.");
  process.exit(1);
}

console.log(`Project: ${url}`);
const supabase = createClient<Database>(url, secretKey, { auth: { persistSession: false } });

const { error: inviteError } = await supabase.auth.admin.inviteUserByEmail(email);
if (inviteError && inviteError.code !== "email_exists") {
  console.error(`The invitation failed: ${inviteError.message}`);
  process.exit(1);
}

const { data, error } = await supabase
  .from("profiles")
  .update({ role: "admin" })
  .eq("email", email)
  .select("user_id");
if (error || data.length !== 1) {
  console.error(`The admin role could not be set: ${error?.message ?? "profile not found"}`);
  process.exit(1);
}

console.log(inviteError ? `${email} already had access and is now an admin.` : `Invited ${email} as admin.`);
