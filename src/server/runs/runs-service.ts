import "server-only";

import { z } from "zod";

import { LIMITS, RUN_EXPIRES_AFTER_MS } from "@/config/limits";
import type { ActionResult } from "@/lib/action-result";
import { normalizeText } from "@/lib/text";
import { requireUser } from "@/server/auth/current-user";
import { createAdminClient } from "@/server/db/admin-client";
import { createSessionClient } from "@/server/db/session-client";
import { deckFileName, signDeckUrl } from "@/server/deck/deck-file";
import { runErrorMessage } from "@/server/runs/run-errors";
import { getRunnableTemplate } from "@/server/templates/templates-service";

const UNIQUE_VIOLATION = "23505";
const DAY_MS = 24 * 60 * 60_000;
export const RUNS_PER_PAGE = 20;

const inputSchema = z
  .string()
  .transform(normalizeText)
  .pipe(
    z
      .string()
      .min(1, "Type your instructions first.")
      .max(
        LIMITS.runInput,
        `Keep your instructions within ${LIMITS.runInput.toLocaleString("en-US")} characters.`,
      ),
  );

const ago = (milliseconds: number) => new Date(Date.now() - milliseconds).toISOString();

/** Queues a run. The caller starts executeRun with the returned id. */
export async function createRun(
  templateId: unknown,
  input: unknown,
): Promise<ActionResult & { id?: string }> {
  const user = await requireUser();

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const template = await getRunnableTemplate(templateId);
  if (!template) return { ok: false, message: "This template is no longer available." };

  await expireRuns(user.id);

  const supabase = createAdminClient();
  const { count, error: countError } = await supabase
    .from("runs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gt("created_at", ago(DAY_MS));
  if (countError) throw new Error(`Could not count runs: ${countError.message}`);
  if ((count ?? 0) >= LIMITS.runsPerDay) {
    return {
      ok: false,
      message: `You reached the limit of ${LIMITS.runsPerDay} runs in 24 hours. Try again later.`,
    };
  }

  const { data, error } = await supabase
    .from("runs")
    .insert({
      user_id: user.id,
      template_version_id: template.versionId,
      template_name: template.name,
      input: parsed.data,
    })
    .select("id")
    .single();
  if (error?.code === UNIQUE_VIOLATION) {
    return { ok: false, message: "You already have a run in progress. Wait for it to finish." };
  }
  if (error) {
    console.error("Creating a run failed", error.code, error.message);
    return { ok: false, message: "The run could not be started. Try again shortly." };
  }
  return { ok: true, id: data.id };
}

/** Row level security decides who can read it: the owner and admins. */
export async function getRun(id: string) {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return null;

  let run = await readRun(id);
  if (run && isExpired(run)) {
    await expireRuns(run.user_id);
    // Not read again: Next.js answers repeated reads in one render from memory.
    run = { ...run, status: "failed", error: "interrupted" };
  }
  if (!run) return null;
  return {
    id: run.id,
    templateName: run.template_name,
    input: run.input,
    status: run.status,
    active: isActive(run),
    outputText: run.output_text,
    pptxPath: run.pptx_path,
    delivery: run.delivery && { status: run.delivery.status, email: run.delivery.to_email },
    errorMessage: run.status === "failed" ? runErrorMessage(run.error) : null,
    createdAt: run.created_at,
  };
}

/** A short-lived link to the PowerPoint file, for the owner and admins. */
export async function getDeckUrl(id: string): Promise<string | null> {
  const run = await getRun(id);
  if (!run || run.active || !run.pptxPath) return null;
  // The first line of the text is the deck's title.
  const title = run.outputText?.split("\n", 1)[0] ?? "";
  return signDeckUrl(run.pptxPath, deckFileName(title));
}

/** Only the person's own runs, also for admins. */
export async function listOwnRuns(page: number) {
  const user = await requireUser();
  await expireRuns(user.id);

  const supabase = await createSessionClient();
  const from = (page - 1) * RUNS_PER_PAGE;
  // One extra row tells whether there is a next page.
  const { data, error } = await supabase
    .from("runs")
    .select("id, template_name, input, status, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + RUNS_PER_PAGE);
  if (error) throw new Error(`Could not list runs: ${error.message}`);
  return {
    runs: data.slice(0, RUNS_PER_PAGE).map((run) => ({
      id: run.id,
      templateName: run.template_name,
      input: run.input,
      status: run.status,
      createdAt: run.created_at,
    })),
    hasNext: data.length > RUNS_PER_PAGE,
  };
}

async function readRun(id: string) {
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("runs")
    .select(
      "id, user_id, template_name, input, status, output_text, pptx_path, error, created_at, delivery:deliveries(status, to_email)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the run: ${error.message}`);
  return data;
}

const isActive = (run: { status: string }) => run.status === "queued" || run.status === "running";

const isExpired = (run: { status: string; created_at: string }) =>
  isActive(run) && Date.parse(run.created_at) < Date.now() - RUN_EXPIRES_AFTER_MS;

/** Closes runs that a server stop left unfinished, so they do not block new ones. */
async function expireRuns(userId: string) {
  const { error } = await createAdminClient()
    .from("runs")
    .update({ status: "failed", error: "interrupted", finished_at: new Date().toISOString() })
    .eq("user_id", userId)
    .in("status", ["queued", "running"])
    .lt("created_at", ago(RUN_EXPIRES_AFTER_MS));
  if (error) console.error("Expiring runs failed", error.message);
}
