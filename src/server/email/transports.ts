import "server-only";

import { setTimeout as sleep } from "node:timers/promises";

import { Resend } from "resend";

import { EMAIL_TIMEOUT_MS } from "@/config/limits";
import { EmailError, type EmailTransport } from "@/server/email/types";
import type { IntegrationSecret } from "@/server/integrations/read-integration";

const RETRY_DELAY_MS = 1_000;
const QUOTA_ERRORS = ["daily_quota_exceeded", "monthly_quota_exceeded"];

/** `resend` holds the saved settings, or null when an admin has not set up email. */
export function getEmailTransport(resend: IntegrationSecret | null): EmailTransport {
  return resend?.sender ? createResendTransport(resend.secret, resend.sender) : logTransport;
}

/** For local development and the public demo. No address or content: hosted logs are kept. */
export const logTransport: EmailTransport = {
  async send({ idempotencyKey, text, attachment }) {
    console.info("Email is turned off; not sent:", {
      key: idempotencyKey,
      textLength: text.length,
      attachmentBytes: attachment?.content.length,
    });
    return { status: "logged" };
  },
};

export function createResendTransport(apiKey: string, from: string): EmailTransport {
  const resend = new Resend(apiKey);
  return {
    async send({ to, subject, text, attachment, idempotencyKey }) {
      for (let attempt = 1; ; attempt += 1) {
        const { data, error } = await resend.emails.send(
          { from, to, subject, text, attachments: attachment && [attachment] },
          { idempotencyKey, signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS) },
        );
        if (!error) return { status: "sent", messageId: data.id };
        if (attempt === 2 || !isTemporary(error)) throw new EmailError(error.name);
        await sleep(RETRY_DELAY_MS);
      }
    },
  };
}

/** No status means the request got no answer. 409 can mean the first attempt is still running. */
function isTemporary({ name, statusCode }: { name: string; statusCode: number | null }) {
  if (QUOTA_ERRORS.includes(name)) return false;
  return (
    statusCode === null ||
    statusCode === 429 ||
    statusCode >= 500 ||
    name === "concurrent_idempotent_requests"
  );
}
