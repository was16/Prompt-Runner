import "server-only";

import type { DeckStyle } from "@/config/deck-style";
import { BANNER_TIMEOUT_MS, UPLOAD_TIMEOUT_MS } from "@/config/limits";
import { formatDay } from "@/lib/format-date";
import { withTimeout } from "@/lib/with-timeout";
import { createAdminClient } from "@/server/db/admin-client";
import { buildPptx } from "@/server/deck/build-pptx";
import { type Deck, deckToText } from "@/server/deck/deck";
import { deckFileName, PPTX_MIME, uploadDeck } from "@/server/deck/deck-file";
import { getEmailTransport } from "@/server/email/transports";
import { EmailError } from "@/server/email/types";
import { readIntegration } from "@/server/integrations/read-integration";
import { downloadBanner } from "@/server/templates/banner-service";

export type RunToDeliver = {
  id: string;
  templateName: string;
  createdAt: string;
  bannerPath: string | null;
  style: DeckStyle;
  ownerEmail: string;
};

/** Builds and stores the PowerPoint file. Throws when there is no file at the end. */
export async function createDeckFile(run: RunToDeliver, deck: Deck) {
  const content = await buildPptx(deck, {
    templateName: run.templateName,
    date: formatDay(run.createdAt),
    style: run.style,
    banner: await loadBanner(run),
  });
  const path = await withTimeout(uploadDeck(run.id, content), UPLOAD_TIMEOUT_MS);
  return { path, content };
}

/** A deck without its banner is still useful, so a failure is only logged. */
async function loadBanner({ id, bannerPath }: RunToDeliver) {
  if (!bannerPath) return null;
  try {
    return await withTimeout(downloadBanner(bannerPath), BANNER_TIMEOUT_MS);
  } catch (error) {
    console.error("A deck was built without its banner", { runId: id, cause: error });
    return null;
  }
}

/** Emails the owner once and records the outcome. Throws when the email was not accepted. */
export async function emailRun(run: RunToDeliver, deck: Deck, file: Buffer) {
  const deliveries = createAdminClient().from("deliveries");

  // The primary key refuses a second delivery of the same run.
  const { error } = await deliveries.insert({ run_id: run.id, to_email: run.ownerEmail });
  if (error) throw new Error(`Could not record a delivery: ${error.message}`);

  const record = async (outcome: {
    status: string;
    error?: string;
    provider_message_id?: string;
    sent_at?: string;
  }) => {
    const { error } = await createAdminClient()
      .from("deliveries")
      .update(outcome)
      .eq("run_id", run.id);
    if (error) console.error("Recording an email failed", { runId: run.id, message: error.message });
  };

  try {
    const receipt = await getEmailTransport(await readIntegration("resend")).send({
      to: run.ownerEmail,
      subject: `Your deck: ${deck.title}`,
      text: [
        deckToText(deck),
        "--",
        `The PowerPoint file is attached. You received this email because you ran "${run.templateName}" in Prompt Runner.`,
      ].join("\n\n"),
      attachment: { filename: deckFileName(deck.title), contentType: PPTX_MIME, content: file },
      idempotencyKey: `run/${run.id}`,
    });
    await record(
      receipt.status === "sent"
        ? {
            status: "sent",
            provider_message_id: receipt.messageId,
            sent_at: new Date().toISOString(),
          }
        : { status: "logged" },
    );
  } catch (error) {
    await record({ status: "failed", error: error instanceof EmailError ? error.code : "internal" });
    throw error;
  }
}
