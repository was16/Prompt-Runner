import "server-only";

import { randomUUID } from "node:crypto";

import { z } from "zod";

import { INTEGRATIONS, type IntegrationId } from "@/config/integrations";
import { INTEGRATION_TEST_TIMEOUT_MS, LIMITS } from "@/config/limits";
import type { ProviderId } from "@/config/providers";
import type { ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/server/auth/current-user";
import { createAdminClient } from "@/server/db/admin-client";
import { getEmailTransport } from "@/server/email/transports";
import { EmailError } from "@/server/email/types";
import {
  apiKeySchema,
  integrationIdSchema,
  keyHint,
  senderSchema,
  serverAddressSchema,
} from "@/server/integrations/integration-input";
import { type IntegrationSecret, readIntegration } from "@/server/integrations/read-integration";
import { type LlmErrorCode, LlmError } from "@/server/llm/errors";
import { generateStructured } from "@/server/llm/generate-structured";
import { getProvider } from "@/server/llm/registry";

const NOT_FOUND: ActionResult = { ok: false, message: "This integration does not exist." };
const TRY_AGAIN: ActionResult = {
  ok: false,
  message: "The change could not be saved. Try again shortly.",
};
const KEY_REFUSED = "The key was refused. Check that it is correct, active and has credit.";
const NO_ANSWER = "The service did not answer. Try again, and check its address or status page.";
const LIMIT_REACHED = "The service accepted the key, but its usage limit is reached.";

export async function listIntegrations() {
  await requireAdmin();
  const { data, error } = await createAdminClient()
    .from("integrations")
    .select("id, hint, sender, updated_at, author:profiles(email)");
  if (error) throw new Error(`Could not list integrations: ${error.message}`);
  return INTEGRATIONS.map((integration) => {
    const row = data.find(({ id }) => id === integration.id);
    return {
      ...integration,
      saved: row
        ? {
            hint: row.hint,
            sender: row.sender,
            updatedAt: row.updated_at,
            updatedBy: row.author?.email ?? null,
          }
        : null,
    };
  });
}

export async function getIntegration(id: string) {
  return (await listIntegrations()).find((integration) => integration.id === id) ?? null;
}

/** For the template form, which marks the other providers as not set up. */
export async function listReadyProviders(): Promise<string[]> {
  const ready = (await listIntegrations()).filter(({ saved }) => saved).map(({ id }) => id);
  return ["mock", ...ready];
}

export async function saveIntegration(
  rawId: unknown,
  input: { secret: unknown; sender: unknown },
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const id = integrationIdSchema.safeParse(rawId);
  if (!id.success) return NOT_FOUND;

  const isAddress = id.data === "ollama";
  const secret = (isAddress ? serverAddressSchema : apiKeySchema).safeParse(input.secret);
  if (!secret.success) return { ok: false, message: secret.error.issues[0].message };
  const sender = id.data === "resend" ? senderSchema.safeParse(input.sender) : null;
  if (sender && !sender.success) return { ok: false, message: sender.error.issues[0].message };

  const { error } = await createAdminClient().rpc("save_integration", {
    p_id: id.data,
    p_secret: secret.data,
    p_hint: isAddress ? secret.data : keyHint(secret.data),
    // The generated type misses that this argument can be null.
    p_sender: (sender?.data ?? null) as string,
    p_updated_by: admin.id,
  });
  if (error) {
    console.error("Saving an integration failed", { id: id.data, code: error.code });
    return TRY_AGAIN;
  }
  return { ok: true, message: "Saved. The next run uses it." };
}

export async function removeIntegration(rawId: unknown): Promise<ActionResult> {
  await requireAdmin();
  const id = integrationIdSchema.safeParse(rawId);
  if (!id.success) return NOT_FOUND;
  const { error } = await createAdminClient().rpc("remove_integration", { p_id: id.data });
  if (error) {
    console.error("Removing an integration failed", { id: id.data, code: error.code });
    return TRY_AGAIN;
  }
  return { ok: true, message: "Removed." };
}

/** Makes one small real call with the saved settings. */
export async function testIntegration(rawId: unknown, model: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const id = integrationIdSchema.safeParse(rawId);
  if (!id.success) return NOT_FOUND;

  let saved: IntegrationSecret | null;
  try {
    saved = await readIntegration(id.data);
  } catch (error) {
    console.error("Reading an integration failed", error);
    return { ok: false, message: "The saved settings could not be read. Save them again." };
  }
  if (!saved) return { ok: false, message: "Save the settings first." };
  return id.data === "resend"
    ? testEmail(saved, admin.email)
    : testProvider(id.data, saved.secret, model);
}

async function testEmail(saved: IntegrationSecret, to: string): Promise<ActionResult> {
  try {
    await getEmailTransport(saved).send({
      to,
      subject: "Prompt Runner test",
      text: "This is a test from Prompt Runner. Email delivery is set up correctly.",
      idempotencyKey: `test/${randomUUID()}`,
    });
    return { ok: true, message: `It works. A test email is on its way to ${to}.` };
  } catch (error) {
    const code = error instanceof EmailError ? error.code : "internal";
    console.error("Testing an integration failed", { id: "resend", code });
    return { ok: false, message: emailTestMessage(code) };
  }
}

function emailTestMessage(code: string): string {
  if (code.endsWith("_api_key")) return KEY_REFUSED;
  if (code === "rate_limit_exceeded" || code.endsWith("quota_exceeded")) return LIMIT_REACHED;
  if (["application_error", "internal_server_error", "service_unavailable", "internal"].includes(code)) {
    return NO_ANSWER;
  }
  return "Resend refused the email. The sender's domain must be verified. Without a verified domain, Resend only sends to the address of your Resend account.";
}

async function testProvider(
  id: Exclude<IntegrationId, "resend"> & ProviderId,
  secret: string,
  rawModel: unknown,
): Promise<ActionResult> {
  const model = z.string().trim().min(1).max(LIMITS.model).safeParse(rawModel);
  if (!model.success) return { ok: false, message: "Enter a model name." };
  const startedAt = Date.now();
  const seconds = () => ((Date.now() - startedAt) / 1000).toFixed(1);
  try {
    await generateStructured(
      getProvider(id, secret),
      {
        model: model.data,
        system: "You check that a connection works.",
        user: 'Answer with the word "ready".',
        maxOutputTokens: 1_000,
        signal: AbortSignal.timeout(INTEGRATION_TEST_TIMEOUT_MS),
      },
      { name: "check", schema: z.object({ answer: z.string() }) },
    );
    return { ok: true, message: `It works. ${model.data} answered in ${seconds()} seconds.` };
  } catch (error) {
    const known = error instanceof LlmError ? error : undefined;
    console.error("Testing an integration failed", {
      id,
      model: model.data,
      seconds: seconds(),
      code: known?.code ?? "internal",
      status: known?.status,
    });
    return { ok: false, message: known ? PROVIDER_TEST_MESSAGES[known.code] : NO_ANSWER };
  }
}

const PROVIDER_TEST_MESSAGES: Record<LlmErrorCode, string> = {
  not_configured: "Save the settings first.",
  auth: KEY_REFUSED,
  rate_limited: LIMIT_REACHED,
  timeout: "The model took too long to answer. Try again, or choose a faster model. A local model can be slow the first time.",
  unavailable: NO_ANSWER,
  // Some providers also answer this way to a wrong key.
  bad_request: "The service refused the request. Check the model name and the key.",
  refused: "The connection works, but this model declined the test. Try another model.",
  truncated: "The connection works, but this model gave no complete answer. Try another model.",
  invalid_output: "The connection works, but this model does not follow the required format. Try another model.",
};
