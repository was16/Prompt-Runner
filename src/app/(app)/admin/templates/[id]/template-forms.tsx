"use client";

import { useActionState, type ChangeEvent } from "react";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { LIMITS } from "@/config/limits";

import {
  removeBannerAction,
  savePromptAction,
  updateDetailsAction,
  uploadBannerAction,
  type DetailsValues,
  type PromptValues,
} from "../actions";
import { PromptFields } from "../prompt-fields";

type PromptFormProps = {
  templateId: string;
  version: number;
  readyProviders: string[];
  current: PromptValues;
};

export function PromptForm({ templateId, version, readyProviders, current }: PromptFormProps) {
  const [state, action] = useActionState(savePromptAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="template_id" value={templateId} />
      <input type="hidden" name="expected_version" value={version} />
      <PromptFields values={state?.values ?? current} readyProviders={readyProviders} />
      <FormMessage result={state} />
      <SubmitButton>Save prompt</SubmitButton>
    </form>
  );
}

export function DetailsForm({ templateId, current }: { templateId: string; current: DetailsValues }) {
  const [state, action] = useActionState(updateDetailsAction, null);
  const values = state?.values ?? current;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="template_id" value={templateId} />
      <FormField
        label="Name"
        name="name"
        defaultValue={values.name}
        maxLength={LIMITS.templateName}
        autoComplete="off"
      />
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
      <FormMessage result={state} />
      <SubmitButton>Save details</SubmitButton>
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
