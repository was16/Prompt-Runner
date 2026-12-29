"use client";

import { useState } from "react";

import { StylePicker } from "@/components/deck/style-picker";
import { FormField, SelectField, TextareaField } from "@/components/form-field";
import { LIMITS } from "@/config/limits";
import { MODEL_PRICES } from "@/config/llm-pricing";
import { PROVIDERS } from "@/config/providers";

import type { TemplateValues } from "./actions";

type Props = { values: TemplateValues; readyProviders: string[]; showActive?: boolean };

export function TemplateFields({ values, readyProviders, showActive = false }: Props) {
  const [color, setColor] = useState(values.deckColor);
  const [font, setFont] = useState(values.deckFont);
  return (
    <div className="grid gap-x-8 gap-y-5 lg:grid-cols-[3fr_2fr]">
      <div className="space-y-4">
        <TextareaField
          label="System prompt"
          hint="What the model is told to do. People who run the template never see it."
          name="system_prompt"
          defaultValue={values.systemPrompt}
          maxLength={LIMITS.systemPrompt}
          className="max-h-[60vh] min-h-60"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {/* The key remounts the select: a form reset does not pick up a new default option. */}
          <SelectField key={values.provider} label="Provider" name="provider" defaultValue={values.provider}>
            {PROVIDERS.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {readyProviders.includes(provider.id) ? provider.label : `${provider.label}, not set up`}
              </option>
            ))}
          </SelectField>
          <FormField
            label="Model"
            hint="Exactly as the provider spells it."
            name="model"
            defaultValue={values.model}
            maxLength={LIMITS.model}
            autoComplete="off"
            list="known-models"
            spellCheck={false}
          />
        </div>
        <datalist id="known-models">
          {MODEL_PRICES.map(({ provider, model, freeTier }) => (
            <option key={model} value={model}>
              {`${PROVIDERS.find(({ id }) => id === provider)?.label}, ${freeTier ? "free tier" : "paid only"}`}
            </option>
          ))}
        </datalist>
      </div>
      <div className="space-y-4">
        <FormField
          label="Name"
          name="name"
          defaultValue={values.name}
          maxLength={LIMITS.templateName}
          autoComplete="off"
        />
        <FormField
          label="Description"
          hint="Optional. One line about what the template does."
          name="description"
          defaultValue={values.description}
          maxLength={LIMITS.templateDescription}
          autoComplete="off"
          required={false}
        />
        <StylePicker color={color} font={font} onColor={setColor} onFont={setFont} />
        {showActive && (
          <label className="flex items-center gap-2 text-sm">
            <input
              key={String(values.active)}
              type="checkbox"
              name="active"
              defaultChecked={values.active}
              className="size-4 accent-primary"
            />
            Active: people can see and run this template
          </label>
        )}
      </div>
    </div>
  );
}
