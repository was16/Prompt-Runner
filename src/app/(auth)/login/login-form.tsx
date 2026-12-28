"use client";

import Link from "next/link";
import { useActionState } from "react";

import { signInAction } from "@/app/(auth)/actions";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";

export function LoginForm() {
  const [state, action] = useActionState(signInAction, null);
  return (
    <form action={action} className="space-y-4">
      <FormField label="Email" name="email" type="email" autoComplete="username" />
      <FormField label="Password" name="password" type="password" autoComplete="current-password" />
      <FormMessage result={state} />
      <SubmitButton className="w-full">Sign in</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="underline underline-offset-4">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}
