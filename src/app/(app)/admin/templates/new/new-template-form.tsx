"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { DEFAULT_DECK_COLOR, DEFAULT_DECK_FONT } from "@/config/deck-style";

import { createTemplateAction, type TemplateValues } from "../actions";
import { TemplateFields } from "../template-fields";

const EMPTY: TemplateValues = {
  name: "",
  description: "",
  active: true,
  deckColor: DEFAULT_DECK_COLOR,
  deckFont: DEFAULT_DECK_FONT,
  systemPrompt: "",
  provider: "mock",
  model: "",
};

export function NewTemplateForm({ readyProviders }: { readyProviders: string[] }) {
  const [state, action] = useActionState(createTemplateAction, null);
  return (
    <form action={action} className="space-y-5 rounded-xl border bg-card p-5">
      <TemplateFields values={state?.values ?? EMPTY} readyProviders={readyProviders} />
      <FormMessage result={state} />
      <SubmitButton>Create template</SubmitButton>
    </form>
  );
}
