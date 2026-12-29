"use client";

import { useActionState, type ChangeEvent } from "react";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { LIMITS } from "@/config/limits";

import {
  removeBannerAction,
  saveTemplateAction,
  type TemplateValues,
  uploadBannerAction,
} from "../actions";
import { TemplateFields } from "../template-fields";

type TemplateFormProps = {
  templateId: string;
  version: number;
  readyProviders: string[];
  current: TemplateValues;
};

export function TemplateForm({ templateId, version, readyProviders, current }: TemplateFormProps) {
  const [state, action] = useActionState(saveTemplateAction, null);
  return (
    <form action={action} className="space-y-5 rounded-xl border bg-card p-5">
      <input type="hidden" name="template_id" value={templateId} />
      <input type="hidden" name="expected_version" value={version} />
      <TemplateFields values={state?.values ?? current} readyProviders={readyProviders} showActive />
      <FormMessage result={state} />
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Save changes</SubmitButton>
        <p className="text-xs text-muted-foreground">
          Changing the prompt, provider or model creates version {version + 1}.
        </p>
      </div>
    </form>
  );
}

/** Stops oversized files in the browser. The server checks again. */
function checkSize(event: ChangeEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const tooLarge = (input.files?.[0]?.size ?? 0) > LIMITS.bannerBytes;
  input.setCustomValidity(tooLarge ? "The image is too large. The limit is 2 MB." : "");
  input.reportValidity();
}

export function BannerForms({ templateId, hasBanner }: { templateId: string; hasBanner: boolean }) {
  const [uploadState, upload] = useActionState(uploadBannerAction, null);
  const [removeState, remove] = useActionState(removeBannerAction, null);
  return (
    <div className="space-y-4">
      <form action={upload} className="space-y-4">
        <input type="hidden" name="template_id" value={templateId} />
        <FormField
          label={hasBanner ? "Replace the image" : "Image"}
          hint="PNG or JPEG, up to 2 MB. Wide images work best, such as 1600 × 400."
          name="banner"
          type="file"
          accept="image/png,image/jpeg"
          onChange={checkSize}
        />
        <FormMessage result={uploadState} />
        <SubmitButton>Upload banner</SubmitButton>
      </form>
      {hasBanner && (
        <form action={remove} className="space-y-4">
          <input type="hidden" name="template_id" value={templateId} />
          <FormMessage result={removeState?.ok ? null : removeState} />
          <SubmitButton variant="outline">Remove banner</SubmitButton>
        </form>
      )}
    </div>
  );
}
