import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth-card";
import { confirmLinkSchema } from "@/server/auth/credentials";

import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm" };

/**
 * Opening the link must not consume its token, because email scanners open links too.
 * The token is only used when the person presses the button.
 */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const link = confirmLinkSchema.safeParse(await searchParams);

  if (!link.success) {
    return (
      <AuthCard title="Invalid link" description="This link is incomplete or not supported.">
        <Link href="/login" className="text-sm underline underline-offset-4">
          Go to sign in
        </Link>
      </AuthCard>
    );
  }

  const { type, token_hash: tokenHash } = link.data;
  return type === "invite" ? (
    <AuthCard title="Welcome" description="You have been invited to Prompt Runner.">
      <ConfirmForm type={type} tokenHash={tokenHash} label="Accept invitation" />
    </AuthCard>
  ) : (
    <AuthCard title="Reset password" description="Continue to choose a new password.">
      <ConfirmForm type={type} tokenHash={tokenHash} label="Continue" />
    </AuthCard>
  );
}
