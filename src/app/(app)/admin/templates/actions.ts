"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionResult, FormResult } from "@/lib/action-result";
import { removeBanner, uploadBanner } from "@/server/templates/banner-service";
import { createTemplate, saveTemplate } from "@/server/templates/templates-service";

export type TemplateValues = {
  name: string;
  description: string;
  active: boolean;
  deckColor: string;
  deckFont: string;
  systemPrompt: string;
  provider: string;
  model: string;
};
type State = FormResult<TemplateValues> | null;

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

const templateValues = (form: FormData): TemplateValues => ({
  name: text(form, "name"),
  description: text(form, "description"),
  active: form.get("active") === "on",
  deckColor: text(form, "deck_color"),
  deckFont: text(form, "deck_font"),
  systemPrompt: text(form, "system_prompt"),
  provider: text(form, "provider"),
  model: text(form, "model"),
});

/** The menu and other pages show templates, so refreshing the layout refreshes them all. */
const refresh = () => revalidatePath("/", "layout");

export async function createTemplateAction(_state: State, form: FormData) {
  const values = templateValues(form);
  const result = await createTemplate(values);
  if (!result.ok) return { ok: false, message: result.message, values };
  refresh();
  redirect(`/admin/templates/${result.id}`);
}

export async function saveTemplateAction(_state: State, form: FormData) {
  const values = templateValues(form);
  const result = await saveTemplate(form.get("template_id"), form.get("expected_version"), values);
  if (result.ok) refresh();
  // Also after a success: the form is reset before the refreshed page arrives.
  return { ...result, values };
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
