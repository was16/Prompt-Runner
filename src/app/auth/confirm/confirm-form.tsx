"use client";

import { useActionState } from "react";

import { confirmEmailLinkAction } from "@/app/(auth)/actions";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";

type ConfirmFormProps = { type: string; tokenHash: string; label: string };

export function ConfirmForm({ type, tokenHash, label }: ConfirmFormProps) {
  const [state, action] = useActionState(confirmEmailLinkAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="token_hash" value={tokenHash} />
      <FormMessage result={state} />
      <SubmitButton className="w-full">{label}</SubmitButton>
    </form>
  );
}
