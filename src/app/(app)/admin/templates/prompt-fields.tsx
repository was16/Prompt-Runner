import { FormField, SelectField, TextareaField } from "@/components/form-field";
import { LIMITS } from "@/config/limits";
import { MODEL_PRICES } from "@/config/llm-pricing";
import { PROVIDERS } from "@/config/providers";

import type { PromptValues } from "./actions";

export function PromptFields({
  values,
  readyProviders,
}: {
  values: PromptValues;
  readyProviders: string[];
}) {
  return (
    <>
      <TextareaField
        label="System prompt"
        hint="What the model is told to do. People who run the template never see it."
        name="system_prompt"
        defaultValue={values.systemPrompt}
        maxLength={LIMITS.systemPrompt}
        className="min-h-40"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {/* The key remounts the select: a form reset does not pick up a new default option. */}
        <SelectField
          key={values.provider}
          label="Provider"
          name="provider"
          defaultValue={values.provider}
        >
          {PROVIDERS.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {readyProviders.includes(provider.id) ? provider.label : `${provider.label}, not set up`}
            </option>
          ))}
        </SelectField>
        <FormField
          label="Model"
          hint="The model name exactly as the provider spells it."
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
    </>
  );
}
