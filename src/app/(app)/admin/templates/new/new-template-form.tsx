"use client";

import { useActionState } from "react";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { LIMITS } from "@/config/limits";

import { createTemplateAction } from "../actions";
import { PromptFields } from "../prompt-fields";

const EMPTY = { name: "", systemPrompt: "", provider: "mock", model: "" };

export function NewTemplateForm({ readyProviders }: { readyProviders: string[] }) {
  const [state, action] = useActionState(createTemplateAction, null);
  const values = state?.values ?? EMPTY;
  return (
    <form action={action} className="space-y-4">
      <FormField
        label="Name"
        name="name"
        defaultValue={values.name}
        maxLength={LIMITS.templateName}
        autoComplete="off"
      />
      <PromptFields values={values} readyProviders={readyProviders} />
      <FormMessage result={state} />
      <SubmitButton>Create template</SubmitButton>
    </form>
  );
}
