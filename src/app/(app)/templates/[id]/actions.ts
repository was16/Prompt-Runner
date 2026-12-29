"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";

import type { FormResult } from "@/lib/action-result";
import { executeRun } from "@/server/runs/execute-run";
import { createRun } from "@/server/runs/runs-service";

export async function runTemplateAction(
  _state: FormResult<{ input: string }> | null,
  form: FormData,
): Promise<FormResult<{ input: string }>> {
  const value = form.get("input");
  const input = typeof value === "string" ? value : "";

  const { ok, message, id } = await createRun(form.get("template_id"), input, {
    deckColor: form.get("deck_color"),
    deckFont: form.get("deck_font"),
  });
  if (!ok || !id) return { ok: false, message, values: { input } };

  // The person sees the run page right away while the provider works.
  after(() => executeRun(id));
  // The menu lists the latest runs.
  revalidatePath("/", "layout");
  redirect(`/runs/${id}`);
}
