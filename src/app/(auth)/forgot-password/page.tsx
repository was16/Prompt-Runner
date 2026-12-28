import type { Metadata } from "next";

import { AuthCard } from "@/components/auth-card";

import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Forgot password" description="We will email you a link to choose a new one.">
      <ForgotPasswordForm />
    </AuthCard>
  );
}
