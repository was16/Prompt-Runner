import { beforeEach, describe, expect, test, vi } from "vitest";

import { INTEGRATION_IDS } from "@/config/integrations";
import { PROVIDER_IDS } from "@/config/providers";
import { EmailError } from "@/server/email/types";
import { apiKeySchema, keyHint, senderSchema, serverAddressSchema } from "@/server/integrations/integration-input";
import { saveIntegration, testIntegration } from "@/server/integrations/integrations-service";
import { LlmError, type LlmErrorCode } from "@/server/llm/errors";

const { rpc, readIntegration, generate, send, requireAdmin } = vi.hoisted(() => ({
  rpc: vi.fn(),
  readIntegration: vi.fn(),
  generate: vi.fn(),
  send: vi.fn(),
  requireAdmin: vi.fn(),
}));
vi.mock("@/server/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/server/db/admin-client", () => ({ createAdminClient: () => ({ rpc }) }));
vi.mock("@/server/integrations/read-integration", () => ({ readIntegration }));
vi.mock("@/server/llm/registry", () => ({ getProvider: () => ({ id: "openai", generate }) }));
vi.mock("@/server/email/transports", () => ({ getEmailTransport: () => ({ send }) }));

const KEY = "sk-very-secret-value-abcd";
let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.resetAllMocks();
  log = vi.spyOn(console, "error").mockImplementation(() => {});
  requireAdmin.mockResolvedValue({ id: "admin-id", email: "admin@example.com" });
  rpc.mockResolvedValue({ error: null });
  readIntegration.mockResolvedValue({ secret: KEY, sender: "a@example.com" });
});

test("every provider except the mock has an integration", () => {
  expect(INTEGRATION_IDS).toEqual(expect.arrayContaining(PROVIDER_IDS.filter((id) => id !== "mock")));
});

describe("input", () => {
  test("keys", () => {
    expect(apiKeySchema.parse(`  ${KEY}\n`)).toBe(KEY);
    for (const key of ["", "short", "sk-with a space inside", "sk-with-ünicode-chars", "x".repeat(501), null]) {
      expect(apiKeySchema.safeParse(key).success).toBe(false);
    }
    expect(keyHint(KEY)).toBe("…abcd");
  });

  test("server addresses", () => {
    expect(serverAddressSchema.parse(" http://localhost:11434/ ")).toBe("http://localhost:11434");
    expect(serverAddressSchema.parse("https://ai.example.com/ollama/")).toBe("https://ai.example.com/ollama");
    for (const address of [
      "localhost:11434",
      "ftp://example.com",
      "file:///etc/passwd",
      "http://name:password@example.com",
      "http://example.com/?a=1",
      "",
      null,
    ]) {
      expect(serverAddressSchema.safeParse(address).success, String(address)).toBe(false);
    }
  });

  test("senders", () => {
    for (const sender of ["runs@example.com", "Prompt Runner <runs@example.com>"]) {
      expect(senderSchema.parse(sender)).toBe(sender);
    }
    for (const sender of ["", "Prompt Runner", "A <b>", "A <a@example.com>, <b@example.com>", "A\nB <a@example.com>"]) {
      expect(senderSchema.safeParse(sender).success, sender).toBe(false);
    }
  });
});

test("saves the key with its hint, and a failure logs no key", async () => {
  await expect(saveIntegration("openai", { secret: KEY, sender: undefined })).resolves.toMatchObject({ ok: true });
  expect(rpc).toHaveBeenCalledWith("save_integration", {
    p_id: "openai",
    p_secret: KEY,
    p_hint: "…abcd",
    p_sender: null,
    p_updated_by: "admin-id",
  });
  rpc.mockResolvedValue({ error: { code: "XX000", message: `about ${KEY}` } });
  await expect(saveIntegration("openai", { secret: KEY, sender: undefined })).resolves.toMatchObject({ ok: false });
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret-value");
});

test("Resend needs a sender, and unknown integrations are refused", async () => {
  await expect(saveIntegration("resend", { secret: KEY, sender: "" })).resolves.toMatchObject({ ok: false });
  await expect(saveIntegration("mock", { secret: KEY, sender: "" })).resolves.toMatchObject({ ok: false });
  expect(rpc).not.toHaveBeenCalled();
});

describe("test button", () => {
  test("success", async () => {
    generate.mockResolvedValue({ json: { answer: "ready" }, text: "", usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(testIntegration("openai", "gpt-6-luna")).resolves.toEqual({
      ok: true,
      message: expect.stringMatching(/^It works\. gpt-6-luna answered in \d+\.\d seconds\.$/),
    });
  });

  test.each<[LlmErrorCode, string]>([
    ["auth", "The key was refused."],
    ["unavailable", "The service did not answer."],
    ["bad_request", "Check the model name and the key."],
    ["timeout", "too long"],
  ])("a provider failure: %s", async (code, message) => {
    generate.mockRejectedValue(new LlmError(code, { cause: new Error(`Wrong key ${KEY}`) }));
    const result = await testIntegration("openai", "gpt-6-luna");
    expect(result.ok).toBe(false);
    expect(result.message).toContain(message);
    expect(JSON.stringify([result, log.mock.calls])).not.toContain("secret-value");
  });

  test.each([
    ["invalid_api_key", "The key was refused."],
    ["validation_error", "domain must be verified"],
    ["application_error", "The service did not answer."],
    ["daily_quota_exceeded", "usage limit"],
  ])("an email failure: %s", async (code, message) => {
    send.mockRejectedValue(new EmailError(code));
    const result = await testIntegration("resend", undefined);
    expect(result.ok).toBe(false);
    expect(result.message).toContain(message);
  });

  test("the test email goes to the admin", async () => {
    send.mockResolvedValue({ status: "sent", messageId: "1" });
    await expect(testIntegration("resend", undefined)).resolves.toMatchObject({ ok: true });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: "admin@example.com" }));
  });

  test("nothing saved, nothing called", async () => {
    readIntegration.mockResolvedValue(null);
    await expect(testIntegration("openai", "m")).resolves.toMatchObject({ ok: false });
    expect(generate).not.toHaveBeenCalled();
  });
});
