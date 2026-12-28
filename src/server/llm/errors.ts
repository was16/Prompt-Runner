import type { LlmUsage } from "@/server/llm/types";

export type LlmErrorCode =
  | "not_configured" // API key missing
  | "auth" // key rejected or account out of credit
  | "rate_limited"
  | "timeout"
  | "unavailable" // network failure or provider 5xx
  | "refused" // the model declined
  | "truncated" // hit maxOutputTokens
  | "bad_request" // e.g. unknown model
  | "invalid_output"; // failed validation twice; thrown by generateStructured, not by adapters

type LlmErrorOptions = { usage?: LlmUsage; status?: number; cause?: unknown };

export class LlmError extends Error {
  readonly code: LlmErrorCode;
  /** Tokens already spent, so a failed run still records its cost. */
  readonly usage?: LlmUsage;
  /** HTTP status from the provider, for the server log. */
  readonly status?: number;

  constructor(code: LlmErrorCode, { usage, status, cause }: LlmErrorOptions = {}) {
    super(`LLM request failed: ${code}`, { cause });
    this.name = "LlmError";
    this.code = code;
    this.usage = usage;
    this.status = status;
  }
}

function codeForStatus(status: number | undefined): LlmErrorCode {
  if (status === undefined || status === 408 || status >= 500) return "unavailable";
  if (status === 401 || status === 402 || status === 403) return "auth";
  if (status === 429) return "rate_limited";
  return "bad_request";
}

/** Turns whatever a vendor SDK or fetch threw into an LlmError. */
export function toLlmError(error: unknown, signal: AbortSignal): LlmError {
  if (error instanceof LlmError) return error;
  if (signal.aborted) return new LlmError("timeout", { cause: error });

  const { status: rawStatus, code } = (error ?? {}) as { status?: unknown; code?: unknown };
  const status = typeof rawStatus === "number" ? rawStatus : undefined;
  // OpenAI reports an account without credit as 429, but waiting does not fix it.
  if (code === "insufficient_quota") return new LlmError("auth", { status, cause: error });
  return new LlmError(codeForStatus(status), { status, cause: error });
}
