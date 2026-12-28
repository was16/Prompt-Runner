import type { LlmErrorCode } from "@/server/llm/errors";

/**
 * `file_failed` and `email_failed`: the answer is fine, but it could not be delivered.
 * `interrupted`: the server stopped mid-run. `internal`: our own bug or database failure.
 */
export type RunErrorCode =
  | LlmErrorCode
  | "file_failed"
  | "email_failed"
  | "interrupted"
  | "internal";

const SETUP =
  "This template is not set up correctly. Ask an admin to check its provider and model.";
const BUSY = "The AI provider is busy or unavailable. Try again in a few minutes.";
const INTERRUPTED = "The run was interrupted. Try again.";

const MESSAGES: Record<RunErrorCode, string> = {
  not_configured: SETUP,
  auth: SETUP,
  bad_request: SETUP,
  rate_limited: BUSY,
  unavailable: BUSY,
  timeout: "The AI provider took too long. Try again, or shorten your instructions.",
  refused: "The AI provider declined this request. Try rephrasing your instructions.",
  truncated: "The answer was too long. Ask for fewer slides or less detail.",
  invalid_output: "The AI provider returned an unusable answer twice. Try again.",
  file_failed:
    "The PowerPoint file could not be created, so nothing was emailed. The text is below.",
  email_failed: "The email could not be sent. The text and the PowerPoint file are available here.",
  interrupted: INTERRUPTED,
  internal: INTERRUPTED,
};

export function runErrorMessage(code: string | null): string {
  return MESSAGES[code as RunErrorCode] ?? INTERRUPTED;
}
