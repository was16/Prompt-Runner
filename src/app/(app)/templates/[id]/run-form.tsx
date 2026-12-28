"use client";

import { useActionState } from "react";

import { TextareaField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { LIMITS } from "@/config/limits";

import { runTemplateAction } from "./actions";

export function RunForm({ templateId, external }: { templateId: string; external: boolean }) {
  const [state, action] = useActionState(runTemplateAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="template_id" value={templateId} />
      <TextareaField
        label="Your instructions"
        hint={
          external
            ? "Your text is sent to an external AI provider. Do not include confidential information."
            : undefined
        }
        name="input"
        defaultValue={state?.values?.input}
        maxLength={LIMITS.runInput}
        className="min-h-40"
      />
      <FormMessage result={state} />
      <SubmitButton>Run</SubmitButton>
    </form>
  );
}
