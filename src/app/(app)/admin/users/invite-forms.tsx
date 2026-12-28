"use client";

import { useActionState } from "react";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";

import { inviteUserAction } from "./actions";

export function InviteForm() {
  const [state, action] = useActionState(inviteUserAction, null);
  return (
    <form action={action} className="max-w-sm space-y-4">
      <FormField label="Email" name="email" type="email" autoComplete="off" />
      <FormMessage result={state} />
      <SubmitButton>Send invitation</SubmitButton>
    </form>
  );
}

export function ResendForm({ email }: { email: string }) {
  const [state, action] = useActionState(inviteUserAction, null);
  return (
    <form action={action} className="flex items-center justify-end gap-3">
      <span role="status" className={state?.ok === false ? "text-destructive" : undefined}>
        {state && (state.ok ? "Sent" : state.message)}
      </span>
      <input type="hidden" name="email" value={email} />
      <SubmitButton variant="outline" size="sm" aria-label={`Resend invitation to ${email}`}>
        Resend
      </SubmitButton>
    </form>
  );
}
