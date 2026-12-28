import "server-only";

import { createAdminClient } from "@/server/db/admin-client";

const BUCKET = "decks";
const URL_LIFETIME_SECONDS = 60;
export const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

/** Safe in every operating system and in HTTP headers, whatever the model wrote. */
export function deckFileName(title: string): string {
  const name = title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
  return `${name || "deck"}.pptx`;
}

export async function uploadDeck(runId: string, content: Buffer): Promise<string> {
  const path = `${runId}.pptx`;
  const { error } = await createAdminClient()
    .storage.from(BUCKET)
    .upload(path, content, { contentType: PPTX_MIME });
  if (error) throw new Error(`Could not upload a deck: ${error.message}`);
  return path;
}

/** A leftover file is unreachable and harmless, so a failure is only logged. */
export async function deleteDeck(path: string) {
  const { error } = await createAdminClient().storage.from(BUCKET).remove([path]);
  if (error) console.error("Deleting a deck failed", path, error.message);
}

/** Only pass paths read from a run the person is allowed to see. */
export async function signDeckUrl(path: string, fileName: string): Promise<string> {
  const { data, error } = await createAdminClient()
    .storage.from(BUCKET)
    .createSignedUrl(path, URL_LIFETIME_SECONDS, { download: fileName });
  if (error) throw new Error(`Could not sign a deck URL: ${error.message}`);
  return data.signedUrl;
}
