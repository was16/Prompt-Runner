"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult, FormResult } from "@/lib/action-result";
import {
  removeIntegration,
  saveIntegration,
  testIntegration,
} from "@/server/integrations/integrations-service";

export type IntegrationValues = { address?: string; sender?: string };

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : undefined);

/** The template forms also show which providers are set up. */
const refresh = () => revalidatePath("/admin", "layout");

export async function saveIntegrationAction(
  _state: FormResult<IntegrationValues> | null,
  form: FormData,
): Promise<FormResult<IntegrationValues>> {
  const address = text(form.get("address"));
  const sender = text(form.get("sender"));
  const result = await saveIntegration(form.get("id"), { secret: address ?? form.get("key"), sender });
  // A key is never sent back to the browser, not even one that was refused.
  if (!result.ok) return { ...result, values: { address, sender } };
  refresh();
  return result;
}

export async function testIntegrationAction(
  _state: FormResult<{ model?: string }> | null,
  form: FormData,
): Promise<FormResult<{ model?: string }>> {
  const model = text(form.get("model"));
  return { ...(await testIntegration(form.get("id"), model)), values: { model } };
}

export async function removeIntegrationAction(
  _state: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const result = await removeIntegration(form.get("id"));
  if (result.ok) refresh();
  return result;
}
