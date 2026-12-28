import "server-only";

import { getEnv } from "@/config/env";
import { LIMITS, RUN_TIMEOUT_MS } from "@/config/limits";
import type { ProviderId } from "@/config/providers";
import { createAdminClient } from "@/server/db/admin-client";
import { type Deck, deckSchema, deckToText } from "@/server/deck/deck";
import { estimateCost } from "@/server/llm/cost";
import { LlmError } from "@/server/llm/errors";
import { generateStructured } from "@/server/llm/generate-structured";
import { getProvider } from "@/server/llm/registry";
import type { LlmUsage } from "@/server/llm/types";
import type { RunErrorCode } from "@/server/runs/run-errors";

/**
 * Runs a queued run to its end and never throws. It does not check permissions:
 * call it only for a run that createRun has just accepted.
 */
export async function executeRun(runId: string): Promise<void> {
  const supabase = createAdminClient();

  // Only one caller can move the run out of `queued`, so it executes at most once.
  const { data: run, error: claimError } = await supabase
    .from("runs")
    .update({ status: "running", started_at: new Date().toISOString() })
    .eq("id", runId)
    .eq("status", "queued")
    .select("input, version:prompt_versions(system_prompt, provider, model)")
    .maybeSingle();
  if (claimError) console.error("Starting a run failed", { runId, message: claimError.message });
  if (!run) return;

  const { provider, model, system_prompt: system } = run.version;

  // Saved only while the run is still `running`: a late result must not revive an expired run.
  const finish = async (
    usage: LlmUsage | undefined,
    outcome:
      | { status: "done"; output_json: Deck; output_text: string }
      | { status: "failed"; error: RunErrorCode },
  ) => {
    const { error } = await supabase
      .from("runs")
      .update({
        ...outcome,
        tokens_in: usage?.inputTokens,
        tokens_out: usage?.outputTokens,
        cost_estimate: usage && estimateCost(provider, model, usage),
        finished_at: new Date().toISOString(),
      })
      .eq("id", runId)
      .eq("status", "running");
    if (error) console.error("Saving a run failed", { runId, message: error.message });
  };

  try {
    const { data: deck, usage } = await generateStructured(
      // The database constraint on this column guarantees a known provider.
      getProvider(provider as ProviderId, getEnv()),
      {
        model,
        system,
        user: run.input,
        maxOutputTokens: LIMITS.runOutputTokens,
        signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
      },
      { name: "deck", schema: deckSchema },
    );
    await finish(usage, { status: "done", output_json: deck, output_text: deckToText(deck) });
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
    await finish(known?.usage, { status: "failed", error: known?.code ?? "internal" });
  }
}
