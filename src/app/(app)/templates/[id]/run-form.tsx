"use client";

import { useActionState, useState } from "react";

import { StylePicker } from "@/components/deck/style-picker";
import { FormMessage } from "@/components/form-message";
import { Icon } from "@/components/icon";
import { SubmitButton } from "@/components/submit-button";
import { TemplateBanner } from "@/components/template-banner";
import { LIMITS } from "@/config/limits";

import { runTemplateAction } from "./actions";

export type RunnableTemplate = {
  id: string;
  name: string;
  description: string;
  deckColor: string;
  deckFont: string;
  bannerUrl: string | null;
  externalProvider: boolean;
};

export function RunForm({ templates, startId }: { templates: RunnableTemplate[]; startId: string }) {
  const [state, action] = useActionState(runTemplateAction, null);
  const [id, setId] = useState(startId);
  // Until someone picks a color or font, the slides follow the chosen template.
  const [color, setColor] = useState<string | null>(null);
  const [font, setFont] = useState<string | null>(null);
  const template = templates.find((item) => item.id === id) ?? templates[0];

  return (
    <div className="space-y-6">
      <div role="group" aria-label="Template" className="flex flex-wrap gap-2">
        {templates.map(({ id: option, name }) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === template.id}
            onClick={() => setId(option)}
            className="min-h-9 max-w-full rounded-md border border-input bg-card px-3 py-1.5 text-left text-sm font-medium wrap-anywhere hover:bg-muted aria-pressed:border-accent-border aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          >
            {name}
          </button>
        ))}
      </div>
      <form action={action} className="space-y-4">
        <input type="hidden" name="template_id" value={template.id} />
        <div className="overflow-hidden rounded-xl border border-input bg-card shadow-lg shadow-black/5 focus-within:border-ring">
          <textarea
            name="input"
            aria-label="Your instructions"
            aria-describedby="input-hint"
            placeholder="Paste your notes or describe the topic."
            defaultValue={state?.values?.input}
            maxLength={LIMITS.runInput}
            required
            className="block field-sizing-content max-h-[60vh] min-h-40 w-full resize-y bg-transparent p-4 text-base outline-none placeholder:text-muted-foreground md:text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-3">
            <div id="input-hint" className="min-w-0 flex-1 basis-52 space-y-0.5 text-xs text-muted-foreground">
              {template.description && <p className="wrap-anywhere">{template.description}</p>}
              {template.externalProvider && (
                <p>Your text is sent to an external AI provider. Do not include confidential information.</p>
              )}
            </div>
            <SubmitButton>
              <Icon name="run" />
              Run
            </SubmitButton>
          </div>
        </div>
        <FormMessage result={state} />
        <StylePicker
          color={color ?? template.deckColor}
          font={font ?? template.deckFont}
          onColor={setColor}
          onFont={setFont}
        />
      </form>
      <TemplateBanner url={template.bannerUrl} />
    </div>
  );
}
