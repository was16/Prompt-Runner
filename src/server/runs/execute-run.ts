import "server-only";

import { deckStyle } from "@/config/deck-style";
import { LIMITS, RUN_TIMEOUT_MS } from "@/config/limits";
import type { ProviderId } from "@/config/providers";
import { createAdminClient } from "@/server/db/admin-client";
import type { Database } from "@/server/db/database.types";
import { type Deck, deckSchema, deckToText } from "@/server/deck/deck";
import { deleteDeck } from "@/server/deck/deck-file";
import { EmailError } from "@/server/email/types";
import { estimateCost } from "@/server/llm/cost";
import { LlmError } from "@/server/llm/errors";
import { generateStructured } from "@/server/llm/generate-structured";
import { loadProvider } from "@/server/llm/load-provider";
import type { LlmUsage } from "@/server/llm/types";
import { createDeckFile, emailRun, type RunToDeliver } from "@/server/runs/deliver-run";
import type { RunErrorCode } from "@/server/runs/run-errors";

type RunUpdate = Database["public"]["Tables"]["runs"]["Update"];

/**
 * Runs a queued run to its end and never throws. It does not check permissions:
 * call it only for a run that createRun has just accepted.
 *
 * The run is `done` only after the file and the email are delivered. Each step saves its
 * result first, so a later failure never loses an answer that was already paid for.
 */
export async function executeRun(runId: string): Promise<void> {
  const run = await claimRun(runId);
  if (!run) return;
  const { provider, model, system_prompt: system, template } = run.version;
  const costOf = (usage: LlmUsage | undefined) => ({
    tokens_in: usage?.inputTokens,
    tokens_out: usage?.outputTokens,
    cost_estimate: usage && estimateCost(provider, model, usage),
  });

  let deck: Deck;
  try {
    const result = await generateStructured(
      // The database constraint on this column guarantees a known provider.
      await loadProvider(provider as ProviderId),
      {
        model,
        system,
        user: run.input,
        maxOutputTokens: LIMITS.runOutputTokens,
        signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
      },
      { name: "deck", schema: deckSchema },
    );
    deck = result.data;
    const saved = await updateRunning(runId, {
      output_json: deck,
      output_text: deckToText(deck),
      ...costOf(result.usage),
    });
    if (!saved) return;
  } catch (error) {
    const known = error instanceof LlmError ? error : undefined;
    // No provider message here: it could repeat the user's instructions.
    console.error("Run failed", {
      runId,
      provider,
      model,
      code: known?.code ?? "internal",
      status: known?.status,
      cause: known ? undefined : error,
    });
    await fail(runId, known?.code ?? "internal", costOf(known?.usage));
    return;
  }

  const delivery: RunToDeliver = {
    id: runId,
    templateName: run.template_name,
    createdAt: run.created_at,
    bannerPath: template.banner_path,
    style: deckStyle(run.deck_color, run.deck_font),
    ownerEmail: run.owner.email,
  };

  let file: Buffer;
  try {
    const { path, content } = await createDeckFile(delivery, deck);
    file = content;
    if (!(await updateRunning(runId, { pptx_path: path }))) {
      await deleteDeck(path);
      return;
    }
  } catch (error) {
    console.error("Creating a deck file failed", { runId, cause: error });
    await fail(runId, "file_failed");
    return;
  }

  try {
    await emailRun(delivery, deck, file);
  } catch (error) {
    console.error("Emailing a run failed", {
      runId,
      code: error instanceof EmailError ? error.code : "internal",
      cause: error instanceof EmailError ? undefined : error,
    });
    await fail(runId, "email_failed");
    return;
  }

  await updateRunning(runId, { status: "done", finished_at: new Date().toISOString() });
}

/** Only one caller can move the run out of `queued`, so it executes at most once. */
async function claimRun(runId: string) {
  const { data, error } = await createAdminClient()
    .from("runs")
    .update({ status: "running", started_at: new Date().toISOString() })
    .eq("id", runId)
    .eq("status", "queued")
    .select(
      "input, template_name, created_at, deck_color, deck_font, owner:profiles(email), version:prompt_versions(system_prompt, provider, model, template:prompt_templates!prompt_versions_template_id_fkey(banner_path))",
    )
    .maybeSingle();
  if (error) console.error("Starting a run failed", { runId, message: error.message });
  return data;
}

/**
 * Saves only while the run is still `running`: a late result must not revive an expired run.
 * Returns whether it was saved.
 */
async function updateRunning(runId: string, change: RunUpdate): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("runs")
    .update(change)
    .eq("id", runId)
    .eq("status", "running")
    .select("id")
    .maybeSingle();
  if (error) console.error("Saving a run failed", { runId, message: error.message });
  return data !== null;
}

async function fail(runId: string, error: RunErrorCode, change: RunUpdate = {}) {
  await updateRunning(runId, {
    ...change,
    status: "failed",
    error,
    finished_at: new Date().toISOString(),
  });
}
