import type { Metadata } from "next";

import { AuthCard } from "@/components/auth-card";
import { PASSWORD_MIN_LENGTH } from "@/server/auth/credentials";
import { requireUser } from "@/server/auth/current-user";

import { SetPasswordForm } from "./set-password-form";

export const metadata: Metadata = { title: "Choose a password" };

export default async function SetPasswordPage() {
  const user = await requireUser();
  return (
    <AuthCard title="Choose a password" description={`For ${user.email}`}>
      <SetPasswordForm minLength={PASSWORD_MIN_LENGTH} />
    </AuthCard>
  );
}
