import { beforeEach, describe, expect, test, vi } from "vitest";

import { EmailError } from "@/server/email/types";
import { LlmError } from "@/server/llm/errors";
import { executeRun } from "@/server/runs/execute-run";

const { state, generate, uploadDeck, deleteDeck, downloadBanner, send } = vi.hoisted(() => ({
  state: {
    run: { status: "queued" } as Record<string, unknown>,
    delivery: null as Record<string, unknown> | null,
  },
  generate: vi.fn(),
  uploadDeck: vi.fn(),
  deleteDeck: vi.fn(),
  downloadBanner: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@/server/llm/load-provider", () => ({ loadProvider: async () => ({ id: "openai", generate }) }));
vi.mock("@/server/integrations/read-integration", () => ({ readIntegration: async () => null }));
vi.mock("@/server/deck/deck-file", async (original) => ({
  ...(await original<object>()),
  uploadDeck,
  deleteDeck,
}));
vi.mock("@/server/templates/banner-service", () => ({ downloadBanner }));
vi.mock("@/server/email/transports", () => ({ getEmailTransport: () => ({ send }) }));
vi.mock("@/server/db/admin-client", () => {
  // One `runs` row that honors the `status` condition of each update, and one `deliveries` row.
  const runs = {
    update: (change: Record<string, unknown>) => ({
      eq: () => ({
        eq: (_column: string, expected: string) => ({
          select: () => ({
            maybeSingle: async () => {
              if (state.run.status !== expected) return { data: null, error: null };
              Object.assign(state.run, change);
              return {
                data: {
                  id: "r1",
                  input: "My private text",
                  template_name: "Status",
                  created_at: "2026-12-28T12:00:00Z",
                  deck_color: "green",
                  deck_font: "arial",
                  owner: { email: "owner@example.com" },
                  version: {
                    system_prompt: "S",
                    provider: "openai",
                    model: "gpt-6-luna",
                    template: { banner_path: "banner.png" },
                  },
                },
                error: null,
              };
            },
          }),
        }),
      }),
    }),
  };
  const deliveries = {
    insert: async (row: Record<string, unknown>) => {
      if (state.delivery) return { error: { message: "duplicate key" } };
      state.delivery = { ...row };
      return { error: null };
    },
    update: (change: Record<string, unknown>) => ({
      eq: async () => {
        Object.assign(state.delivery!, change);
        return { error: null };
      },
    }),
  };
  return {
    createAdminClient: () => ({ from: (table: string) => (table === "runs" ? runs : deliveries) }),
  };
});

const usage = { inputTokens: 1_000_000, outputTokens: 0 };
const deck = { title: "T", slides: [{ title: "S", layout: "bullets", items: [{ label: "", text: "B" }], notes: "" }] };
const answer = { output_json: deck, output_text: "T\n\n1. S\n- B", tokens_in: 1_000_000, cost_estimate: 0.1 };

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.resetAllMocks();
  log = vi.spyOn(console, "error").mockImplementation(() => {});
  state.run = { status: "queued" };
  state.delivery = null;
  generate.mockResolvedValue({ json: deck, text: "", usage });
  uploadDeck.mockResolvedValue("r1.pptx");
  downloadBanner.mockRejectedValue(new Error("no banner"));
  send.mockResolvedValue({ status: "sent", messageId: "msg_1" });
});

test("a run is done after the answer, the file and the email", async () => {
  send.mockImplementation(async () => {
    expect(state.run).toMatchObject({ status: "running", pptx_path: "r1.pptx", ...answer });
    return { status: "sent", messageId: "msg_1" };
  });
  await executeRun("r1");
  expect(state.run).toMatchObject({ status: "done", pptx_path: "r1.pptx", ...answer });
  expect(send).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      to: "owner@example.com",
      subject: "Your deck: T",
      text: expect.stringContaining("1. S\n- B"),
      idempotencyKey: "run/r1",
      attachment: expect.objectContaining({ filename: "T.pptx", content: uploadDeck.mock.calls[0][1] }),
    }),
  );
  expect(state.delivery).toMatchObject({
    run_id: "r1",
    to_email: "owner@example.com",
    status: "sent",
    provider_message_id: "msg_1",
  });
});

test("executes at most once", async () => {
  await Promise.all([executeRun("r1"), executeRun("r1")]);
  expect(generate).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
});

test("email turned off is not a failure", async () => {
  send.mockResolvedValue({ status: "logged" });
  await executeRun("r1");
  expect(state.run.status).toBe("done");
  expect(state.delivery).toMatchObject({ status: "logged" });
});

describe("failures", () => {
  test("a result that arrives after the run expired is dropped", async () => {
    generate.mockImplementation(async () => {
      state.run.status = "failed";
      return { json: deck, text: "", usage };
    });
    await executeRun("r1");
    expect(state.run).not.toHaveProperty("output_text");
    expect(uploadDeck).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  test("a file uploaded after the run expired is deleted, and nothing is emailed", async () => {
    uploadDeck.mockImplementation(async () => {
      state.run.status = "failed";
      return "r1.pptx";
    });
    await executeRun("r1");
    expect(deleteDeck).toHaveBeenCalledWith("r1.pptx");
    expect(send).not.toHaveBeenCalled();
  });

  test("a provider failure keeps its code and cost, and the log has no user text", async () => {
    const cause = new Error("Provider says: My private text");
    generate.mockRejectedValue(new LlmError("timeout", { usage, cause }));
    await executeRun("r1");
    expect(state.run).toMatchObject({ status: "failed", error: "timeout", cost_estimate: 0.1 });
    expect(send).not.toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("private");
  });

  test("an unexpected error still ends the run", async () => {
    generate.mockRejectedValue(new Error("bug"));
    await executeRun("r1");
    expect(state.run).toMatchObject({ status: "failed", error: "internal" });
  });

  test("without a file the run fails, keeps the answer and emails nothing", async () => {
    uploadDeck.mockRejectedValue(new Error("storage is down"));
    await executeRun("r1");
    expect(state.run).toMatchObject({ status: "failed", error: "file_failed", ...answer });
    expect(send).not.toHaveBeenCalled();
  });

  test("without an email the run fails, and keeps the answer and the file", async () => {
    send.mockRejectedValue(new EmailError("validation_error"));
    await executeRun("r1");
    expect(state.run).toMatchObject({
      status: "failed",
      error: "email_failed",
      pptx_path: "r1.pptx",
      ...answer,
    });
    expect(state.delivery).toMatchObject({ status: "failed", error: "validation_error" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("owner@example.com");
  });

  test("a run that already has a delivery is not emailed again", async () => {
    state.delivery = { status: "sent" };
    await executeRun("r1");
    expect(send).not.toHaveBeenCalled();
    expect(state.run).toMatchObject({ status: "failed", error: "email_failed" });
  });
});
