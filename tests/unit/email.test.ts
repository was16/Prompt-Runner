import { beforeEach, expect, test, vi } from "vitest";

import type { Env } from "@/config/env";
import { createResendTransport, getEmailTransport, logTransport } from "@/server/email/transports";

vi.mock("node:timers/promises", () => ({ setTimeout: async () => {} }));

const message = {
  to: "person@example.com",
  subject: "Your deck: Status",
  text: "Private result",
  attachment: { filename: "Status.pptx", contentType: "application/x", content: Buffer.from("file") },
  idempotencyKey: "run/1",
};
const request = vi.fn<typeof fetch>();
const reply = (status: number, body: object) => Response.json(body, { status });
const failure = (statusCode: number, name: string) =>
  reply(statusCode, { statusCode, name, message: "About person@example.com" });
const send = () => createResendTransport("re_test", "App <app@example.com>").send(message);

beforeEach(() => {
  vi.restoreAllMocks();
  request.mockReset();
  vi.stubGlobal("fetch", request);
});

test("sends the text and the file", async () => {
  request.mockResolvedValue(reply(200, { id: "msg_1" }));
  await expect(send()).resolves.toEqual({ status: "sent", messageId: "msg_1" });

  const [url, init] = request.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  const headers = new Headers(init?.headers);
  expect(headers.get("authorization")).toBe("Bearer re_test");
  expect(headers.get("idempotency-key")).toBe("run/1");
  const body = JSON.parse(init?.body as string);
  expect(body).toMatchObject({
    from: "App <app@example.com>",
    to: "person@example.com",
    subject: message.subject,
    text: message.text,
    attachments: [{ filename: "Status.pptx", content: Buffer.from("file").toString("base64") }],
  });
  expect(body.html).toBeUndefined();
});

test.each([
  ["no answer", () => Promise.reject(new TypeError("fetch failed"))],
  ["a rate limit", async () => failure(429, "rate_limit_exceeded")],
  ["a server error", async () => failure(500, "internal_server_error")],
  ["its own first attempt", async () => failure(409, "concurrent_idempotent_requests")],
])("retries once after %s, with the same key", async (_name, first) => {
  request.mockImplementationOnce(first).mockResolvedValueOnce(reply(200, { id: "msg_2" }));
  await expect(send()).resolves.toMatchObject({ status: "sent" });
  const keys = request.mock.calls.map(([, init]) => new Headers(init?.headers).get("idempotency-key"));
  expect(keys).toEqual(["run/1", "run/1"]);
});

test("gives up after the second attempt", async () => {
  request.mockImplementation(async () => failure(503, "service_unavailable"));
  await expect(send()).rejects.toMatchObject({ code: "service_unavailable" });
  expect(request).toHaveBeenCalledTimes(2);
});

test.each([
  [403, "validation_error"],
  [401, "invalid_api_key"],
  [429, "daily_quota_exceeded"],
])("does not repeat a request refused with %i %s", async (status, name) => {
  request.mockImplementation(async () => failure(status, name));
  const error = await send().catch((reason: unknown) => reason);
  expect(error).toMatchObject({ code: name });
  expect(String(error)).not.toContain("person@example.com");
  expect(request).toHaveBeenCalledTimes(1);
});

test("without a key, nothing is sent and the log has no address or content", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const transport = getEmailTransport({} as Env);
  expect(transport).toBe(logTransport);
  await expect(transport.send(message)).resolves.toEqual({ status: "logged" });
  expect(request).not.toHaveBeenCalled();
  expect(JSON.stringify(log.mock.calls)).toContain("run/1");
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/person@|Private|Status/);
});
