import "server-only";

import { randomUUID } from "node:crypto";

import { LIMITS } from "@/config/limits";
import type { ActionResult } from "@/lib/action-result";
import { requireAdmin, requireUser } from "@/server/auth/current-user";
import { createAdminClient } from "@/server/db/admin-client";
import { detectBannerType } from "@/server/templates/image-type";
import { templateIdSchema } from "@/server/templates/template-input";

const BUCKET = "banners";
const URL_LIFETIME_SECONDS = 60 * 60;
const FAILED: ActionResult = { ok: false, message: "The banner could not be saved. Try again shortly." };
const NOT_FOUND: ActionResult = { ok: false, message: "This template does not exist." };

type AdminClient = ReturnType<typeof createAdminClient>;

/** Only pass paths read from a template the person is allowed to see. */
export async function getBannerUrls(paths: string[]): Promise<Map<string, string>> {
  await requireUser();
  if (paths.length === 0) return new Map();
  const { data, error } = await createAdminClient()
    .storage.from(BUCKET)
    .createSignedUrls(paths, URL_LIFETIME_SECONDS);
  if (error) {
    // A missing picture should not take the page down.
    console.error("Signing banner URLs failed", error.message);
    return new Map();
  }
  return new Map(
    data.flatMap(({ path, signedUrl, error: missing }) => (path && signedUrl && !missing ? [[path, signedUrl]] : [])),
  );
}

export async function getBannerUrl(path: string | null): Promise<string | null> {
  return path ? ((await getBannerUrls([path])).get(path) ?? null) : null;
}

/** For the server's own use: it does not check who is asking. */
export async function downloadBanner(path: string): Promise<Uint8Array> {
  const { data, error } = await createAdminClient().storage.from(BUCKET).download(path);
  if (error) throw new Error(`Could not download a banner: ${error.message}`);
  return new Uint8Array(await data.arrayBuffer());
}

export async function uploadBanner(templateId: unknown, file: unknown): Promise<ActionResult> {
  await requireAdmin();
  const id = templateIdSchema.safeParse(templateId);
  if (!id.success) return NOT_FOUND;
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose an image." };
  if (file.size > LIMITS.bannerBytes) {
    return { ok: false, message: "The image is too large. The limit is 2 MB." };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectBannerType(bytes);
  if (!type) return { ok: false, message: "Use a PNG or JPEG image." };

  const supabase = createAdminClient();
  const current = await findBanner(supabase, id.data);
  if (!current.ok) return current.result;

  // Upload, switch, then delete: a failure at any step leaves a working banner.
  const path = `${id.data}/${randomUUID()}.${type.extension}`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: type.mime });
  if (uploadError) {
    console.error("Uploading a banner failed", uploadError.message);
    return FAILED;
  }
  if (!(await setBanner(supabase, id.data, path))) {
    await deleteFile(supabase, path);
    return FAILED;
  }
  if (current.path) await deleteFile(supabase, current.path);
  return { ok: true, message: "Banner saved." };
}

export async function removeBanner(templateId: unknown): Promise<ActionResult> {
  await requireAdmin();
  const id = templateIdSchema.safeParse(templateId);
  if (!id.success) return NOT_FOUND;

  const supabase = createAdminClient();
  const current = await findBanner(supabase, id.data);
  if (!current.ok) return current.result;
  if (!(await setBanner(supabase, id.data, null))) return FAILED;
  if (current.path) await deleteFile(supabase, current.path);
  return { ok: true, message: "Banner removed." };
}

async function findBanner(supabase: AdminClient, id: string) {
  const { data, error } = await supabase
    .from("prompt_templates")
    .select("banner_path")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("Loading a banner failed", error.message);
    return { ok: false as const, result: FAILED };
  }
  if (!data) return { ok: false as const, result: NOT_FOUND };
  return { ok: true as const, path: data.banner_path };
}

async function setBanner(supabase: AdminClient, id: string, path: string | null) {
  const { error } = await supabase.from("prompt_templates").update({ banner_path: path }).eq("id", id);
  if (error) console.error("Updating a banner failed", error.message);
  return !error;
}

/** A leftover file is unreachable and harmless, so a failure is only logged. */
async function deleteFile(supabase: AdminClient, path: string) {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.error("Deleting a banner file failed", path, error.message);
}
