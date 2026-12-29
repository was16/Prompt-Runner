import "server-only";

import { PROVIDERS } from "@/config/providers";
import type { ActionResult } from "@/lib/action-result";
import { requireAdmin, requireUser } from "@/server/auth/current-user";
import { createAdminClient } from "@/server/db/admin-client";
import { createSessionClient } from "@/server/db/session-client";
import {
  expectedVersionSchema,
  newTemplateSchema,
  templateIdSchema,
  templateSchema,
} from "@/server/templates/template-input";

const TRY_AGAIN = "The template could not be saved. Try again shortly.";
const NOT_FOUND = "This template does not exist.";

// For people running templates --------------------------------------------------

export async function listAvailableTemplates() {
  await requireUser();
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("prompt_templates")
    .select("id, name, description, deck_color, deck_font, banner_path, current_version_id")
    // Row level security already hides inactive templates from users, but not from admins.
    .eq("active", true)
    .not("current_version_id", "is", null)
    .order("name");
  if (error) throw new Error(`Could not list templates: ${error.message}`);

  // Users cannot read versions, so the admin client fetches the one harmless column.
  const { data: versions, error: versionsError } = await createAdminClient()
    .from("prompt_versions")
    .select("id, provider")
    .in(
      "id",
      data.flatMap(({ current_version_id: id }) => id ?? []),
    );
  if (versionsError) throw new Error(`Could not load the versions: ${versionsError.message}`);
  const providers = new Map(versions.map(({ id, provider }) => [id, provider]));

  return data.map((template) => ({
    id: template.id,
    name: template.name,
    description: template.description,
    deckColor: template.deck_color,
    deckFont: template.deck_font,
    bannerPath: template.banner_path,
    externalProvider: PROVIDERS.some(
      ({ id, external }) => external && id === providers.get(template.current_version_id ?? ""),
    ),
  }));
}

/** What a run needs from an active template. */
export async function getRunnableTemplate(id: unknown) {
  await requireUser();
  const parsedId = templateIdSchema.safeParse(id);
  if (!parsedId.success) return null;

  // The session client checks that this person may see the template.
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("prompt_templates")
    .select("id, name, deck_color, deck_font, current_version_id")
    .eq("id", parsedId.data)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error(`Could not load the template: ${error.message}`);
  if (!data?.current_version_id) return null;

  return {
    id: data.id,
    name: data.name,
    deckColor: data.deck_color,
    deckFont: data.deck_font,
    versionId: data.current_version_id,
  };
}

// For admins --------------------------------------------------------------------

export async function listTemplates() {
  await requireAdmin();
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("prompt_templates")
    .select(
      "id, name, active, banner_path, current:prompt_versions!prompt_templates_current_version_fkey(version, provider, model)",
    )
    .order("name");
  if (error) throw new Error(`Could not list templates: ${error.message}`);
  return data.map(({ banner_path: bannerPath, ...template }) => ({ ...template, bannerPath }));
}

export async function getTemplate(id: string) {
  await requireAdmin();
  if (!templateIdSchema.safeParse(id).success) return null;
  const supabase = await createSessionClient();

  const { data: template, error } = await supabase
    .from("prompt_templates")
    .select("id, name, description, active, deck_color, deck_font, banner_path, current_version_id")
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
    description: template.description,
    active: template.active,
    deckColor: template.deck_color,
    deckFont: template.deck_font,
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
    p_description: parsed.data.description,
    p_deck_color: parsed.data.deckColor,
    p_deck_font: parsed.data.deckFont,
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

/** Saves details and prompt together. Only a changed prompt, provider or model adds a version. */
export async function saveTemplate(
  id: unknown,
  expectedVersion: unknown,
  input: unknown,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsedId = templateIdSchema.safeParse(id);
  const parsedVersion = expectedVersionSchema.safeParse(expectedVersion);
  if (!parsedId.success || !parsedVersion.success) return { ok: false, message: NOT_FOUND };
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { data, error } = await createAdminClient().rpc("save_template", {
    p_template_id: parsedId.data,
    p_expected_version: parsedVersion.data,
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_active: parsed.data.active,
    p_deck_color: parsed.data.deckColor,
    p_deck_font: parsed.data.deckFont,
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
    console.error("Saving a template failed", error.code, error.message);
    return { ok: false, message: TRY_AGAIN };
  }

  // The generated type misses that the function returns null when the prompt did not change.
  const version = data as number | null;
  return {
    ok: true,
    message: version === null ? "Changes saved." : `Saved as version ${version}.`,
  };
}
