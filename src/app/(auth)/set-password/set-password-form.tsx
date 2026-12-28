"use client";

import { useActionState } from "react";

import { setPasswordAction } from "@/app/(auth)/actions";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";

export function SetPasswordForm({ minLength }: { minLength: number }) {
  const [state, action] = useActionState(setPasswordAction, null);
  return (
    <form action={action} className="space-y-4">
      <FormField
        label="New password"
        hint={`At least ${minLength} characters.`}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={minLength}
      />
      <FormField
        label="Repeat the password"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        minLength={minLength}
      />
      <FormMessage result={state} />
      <SubmitButton className="w-full">Save password</SubmitButton>
    </form>
  );
}
