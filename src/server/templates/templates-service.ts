import "server-only";

import type { ActionResult } from "@/lib/action-result";
import { requireAdmin, requireUser } from "@/server/auth/current-user";
import { createAdminClient } from "@/server/db/admin-client";
import { createSessionClient } from "@/server/db/session-client";
import {
  detailsSchema,
  expectedVersionSchema,
  newTemplateSchema,
  promptSchema,
  templateIdSchema,
} from "@/server/templates/template-input";

const TRY_AGAIN = "The template could not be saved. Try again shortly.";
const NOT_FOUND = "This template does not exist.";

// For people running templates --------------------------------------------------

export type AvailableTemplate = { id: string; name: string; bannerPath: string | null };

export async function listAvailableTemplates(): Promise<AvailableTemplate[]> {
  await requireUser();
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("prompt_templates")
    .select("id, name, banner_path")
    // Row level security already hides inactive templates from users, but not from admins.
    .eq("active", true)
    .not("current_version_id", "is", null)
    .order("name");
  if (error) throw new Error(`Could not list templates: ${error.message}`);
  return data.map(({ id, name, banner_path }) => ({ id, name, bannerPath: banner_path }));
}

export async function getAvailableTemplate(id: string): Promise<AvailableTemplate | null> {
  await requireUser();
  if (!templateIdSchema.safeParse(id).success) return null;
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("prompt_templates")
    .select("id, name, banner_path")
    .eq("id", id)
    .eq("active", true)
    .not("current_version_id", "is", null)
    .maybeSingle();
  if (error) throw new Error(`Could not load the template: ${error.message}`);
  return data && { id: data.id, name: data.name, bannerPath: data.banner_path };
}

// For admins --------------------------------------------------------------------

export async function listTemplates() {
  await requireAdmin();
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("prompt_templates")
    .select(
      "id, name, active, current:prompt_versions!prompt_templates_current_version_fkey(version, provider, model)",
    )
    .order("name");
  if (error) throw new Error(`Could not list templates: ${error.message}`);
  return data;
}

export async function getTemplate(id: string) {
  await requireAdmin();
  if (!templateIdSchema.safeParse(id).success) return null;
  const supabase = await createSessionClient();

  const { data: template, error } = await supabase
    .from("prompt_templates")
    .select("id, name, active, banner_path, current_version_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the template: ${error.message}`);
  if (!template) return null;

  const { data: versions, error: versionsError } = await supabase
    .from("prompt_versions")
    .select("id, version, system_prompt, provider, model, created_at, author:profiles(email)")
    .eq("template_id", id)
    .order("version", { ascending: false });
  if (versionsError) throw new Error(`Could not load the versions: ${versionsError.message}`);

  const current = versions.find((version) => version.id === template.current_version_id);
  if (!current) throw new Error(`Template ${id} has no current version`);

  return {
    id: template.id,
    name: template.name,
    active: template.active,
    bannerPath: template.banner_path,
    current,
    versions,
  };
}

export async function createTemplate(input: unknown): Promise<ActionResult & { id?: string }> {
  const admin = await requireAdmin();
  const parsed = newTemplateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { data, error } = await createAdminClient().rpc("create_prompt_template", {
    p_name: parsed.data.name,
    p_system_prompt: parsed.data.systemPrompt,
    p_provider: parsed.data.provider,
    p_model: parsed.data.model,
    p_created_by: admin.id,
  });
  if (error) {
    console.error("Template creation failed", error.code, error.message);
    return { ok: false, message: TRY_AGAIN };
  }
  return { ok: true, id: data };
}

export async function savePrompt(
  id: unknown,
  expectedVersion: unknown,
  input: unknown,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsedId = templateIdSchema.safeParse(id);
  const parsedVersion = expectedVersionSchema.safeParse(expectedVersion);
  if (!parsedId.success || !parsedVersion.success) return { ok: false, message: NOT_FOUND };
  const parsed = promptSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { data, error } = await createAdminClient().rpc("save_prompt_version", {
    p_template_id: parsedId.data,
    p_expected_version: parsedVersion.data,
    p_system_prompt: parsed.data.systemPrompt,
    p_provider: parsed.data.provider,
    p_model: parsed.data.model,
    p_created_by: admin.id,
  });
  if (error?.code === "PT409") {
    return {
      ok: false,
      message:
        "Someone else saved a newer version while you were editing. Copy your changes, then reload the page.",
    };
  }
  if (error?.code === "PT404") return { ok: false, message: NOT_FOUND };
  if (error) {
    console.error("Saving a prompt version failed", error.code, error.message);
    return { ok: false, message: TRY_AGAIN };
  }

  // The generated type misses that the function returns null when nothing changed.
  const version = data as number | null;
  return {
    ok: true,
    message: version === null ? "There is nothing to save." : `Saved as version ${version}.`,
  };
}

export async function updateDetails(id: unknown, input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsedId = templateIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND };
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { data, error } = await createAdminClient()
    .from("prompt_templates")
    .update(parsed.data)
    .eq("id", parsedId.data)
    .select("id");
  if (error) {
    console.error("Updating a template failed", error.code, error.message);
    return { ok: false, message: TRY_AGAIN };
  }
  return data.length === 1 ? { ok: true, message: "Details saved." } : { ok: false, message: NOT_FOUND };
}
