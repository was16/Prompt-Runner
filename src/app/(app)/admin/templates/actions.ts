"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionResult, FormResult } from "@/lib/action-result";
import { removeBanner, uploadBanner } from "@/server/templates/banner-service";
import { createTemplate, savePrompt, updateDetails } from "@/server/templates/templates-service";

export type PromptValues = { systemPrompt: string; provider: string; model: string };
export type DetailsValues = { name: string; active: boolean };

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

const promptValues = (form: FormData): PromptValues => ({
  systemPrompt: text(form, "system_prompt"),
  provider: text(form, "provider"),
  model: text(form, "model"),
});

/** The header is shared, so refreshing the layout refreshes every page that lists templates. */
const refresh = () => revalidatePath("/", "layout");

export async function createTemplateAction(
  _state: FormResult<PromptValues & { name: string }> | null,
  form: FormData,
): Promise<FormResult<PromptValues & { name: string }>> {
  const values = { ...promptValues(form), name: text(form, "name") };
  const result = await createTemplate(values);
  if (!result.ok) return { ok: false, message: result.message, values };
  refresh();
  redirect(`/admin/templates/${result.id}`);
}

export async function savePromptAction(
  _state: FormResult<PromptValues> | null,
  form: FormData,
): Promise<FormResult<PromptValues>> {
  const values = promptValues(form);
  const result = await savePrompt(form.get("template_id"), form.get("expected_version"), values);
  if (!result.ok) return { ...result, values };
  refresh();
  return result;
}

export async function updateDetailsAction(
  _state: FormResult<DetailsValues> | null,
  form: FormData,
): Promise<FormResult<DetailsValues>> {
  const values = { name: text(form, "name"), active: form.get("active") === "on" };
  const result = await updateDetails(form.get("template_id"), values);
  if (!result.ok) return { ...result, values };
  refresh();
  return result;
}

export async function uploadBannerAction(
  _state: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const result = await uploadBanner(form.get("template_id"), form.get("banner"));
  if (result.ok) refresh();
  return result;
}

export async function removeBannerAction(
  _state: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const result = await removeBanner(form.get("template_id"));
  if (result.ok) refresh();
  return result;
}
