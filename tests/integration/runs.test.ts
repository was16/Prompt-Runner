import { randomUUID } from "node:crypto";

import JSZip from "jszip";
import { afterAll, afterEach, beforeAll, describe, expect, inject, test } from "vitest";

import type { SentEmail } from "./fake-resend";
import {
  anonymousClient,
  clientFor,
  createUser,
  deleteUsers,
  PASSWORD,
  SEED_PASSWORD,
  service,
} from "./supabase";
import { PNG } from "../images";
import { saveTestIntegrations } from "./test-integrations";
import { type Page, Visitor } from "./visitor";

const SEED_TEMPLATE = "00000000-0000-4000-8000-000000000010";
const SETUP_MESSAGE = "This template is not set up correctly.";

const emails: string[] = [];
const templates: string[] = [];
const files: string[] = [];

/** A fresh user per test: each person can only have one active run. */
async function newUser(label = "runner") {
  const { id, email } = await createUser(label);
  emails.push(email);
  const visitor = new Visitor();
  await visitor.signIn(email, PASSWORD);
  return { id, email, visitor };
}

async function newTemplate(provider: string, model: string) {
  const { data } = await service
    .rpc("create_prompt_template", {
      p_name: `Run test ${randomUUID()}`,
      p_system_prompt: "Be brief.",
      p_provider: provider,
      p_model: model,
      p_created_by: "00000000-0000-4000-8000-000000000001",
    })
    .throwOnError();
  templates.push(data);
  return data;
}

async function submit(visitor: Visitor, templateId: string, input: string) {
  const page = await visitor.open(`/templates/${templateId}`);
  return visitor.submit(visitor.form(page, "Run"), { input });
}

async function runRow(page: Page) {
  const id = page.path.replace("/runs/", "");
  const { data } = await service.from("runs").select().eq("id", id).single().throwOnError();
  return data;
}

async function finished(visitor: Visitor, page: Page) {
  expect(page.path).toMatch(/^\/runs\/[0-9a-f-]{36}$/);
  const deadline = Date.now() + 10_000;
  for (;;) {
    const row = await runRow(page);
    if (row.status === "done" || row.status === "failed") {
      if (row.pptx_path) files.push(row.pptx_path);
      return { row, html: (await visitor.open(page.path)).html };
    }
    if (Date.now() > deadline) throw new Error(`The run is still ${row.status}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

const pastRun = async (userId: string, change: object = {}) => {
  const { data: version } = await service
    .from("prompt_versions")
    .select("id")
    .eq("template_id", SEED_TEMPLATE)
    .limit(1)
    .single()
    .throwOnError();
  return {
    user_id: userId,
    template_version_id: version.id,
    template_name: "Past run",
    input: "Past input",
    status: "done",
    ...change,
  };
};

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const admin = new Visitor();
beforeAll(async () => {
  await admin.signIn("admin@example.com", SEED_PASSWORD);
});

afterAll(async () => {
  if (files.length > 0) await service.storage.from("decks").remove(files);
  await deleteUsers(...emails);
  // Versions cannot be deleted, so the templates stay behind, inactive.
  if (templates.length > 0) {
    await service.from("prompt_templates").update({ active: false }).in("id", templates);
  }
});

describe("running a template", () => {
  test("the seeded template works with no API key", async () => {
    const { visitor } = await newUser();
    const page = await submit(visitor, SEED_TEMPLATE, "Design is done.\r\nTesting starts Monday.");
    const { row, html } = await finished(visitor, page);

    expect(row).toMatchObject({
      status: "done",
      error: null,
      input: "Design is done.\nTesting starts Monday.",
      template_name: "Project status deck",
      cost_estimate: 0,
    });
    expect(row.tokens_in).toBeGreaterThan(0);
    expect(row.tokens_out).toBeGreaterThan(0);
    expect(row.finished_at).not.toBeNull();
    const { slides } = row.output_json as { slides: { layout: string }[] };
    expect(slides.map(({ layout }) => layout)).toEqual(["bullets", "numbers", "cards", "timeline", "bullets"]);
    expect(html).toContain("Testing starts Monday.");
    expect(html).toContain("4. Next steps");
    expect((await visitor.open("/runs")).html).toContain(page.path);
  });

  test("the slides use the template's style unless the person picks another", async () => {
    const { visitor } = await newUser();
    const template = await newTemplate("mock", "mock-deck");
    await service
      .from("prompt_templates")
      .update({ deck_color: "violet", deck_font: "figtree" })
      .eq("id", template)
      .throwOnError();
    const styleOf = async (choice: Record<string, string>) => {
      const form = visitor.form(await visitor.open(`/templates/${template}`), "Run");
      const { row, html } = await finished(visitor, await visitor.submit(form, { input: "Text", ...choice }));
      const file = await service.storage.from("decks").download(row.pptx_path!);
      const zip = await JSZip.loadAsync(await file.data!.arrayBuffer());
      return { row, html, cover: await zip.file("ppt/slides/slide1.xml")!.async("string"), names: Object.keys(zip.files) };
    };

    const own = await styleOf({});
    expect(own.row).toMatchObject({ deck_color: "violet", deck_font: "figtree" });
    expect(own.cover).toContain("2E1065");
    expect(own.names.filter((name) => name.endsWith(".fntdata"))).toHaveLength(2);
    // The preview uses the same color.
    expect(own.html).toContain("#2E1065");

    const picked = await styleOf({ deck_color: "teal", deck_font: "arial" });
    expect(picked.row).toMatchObject({ deck_color: "teal", deck_font: "arial" });
    expect(picked.cover).toContain("0B3B38");

    const form = visitor.form(await visitor.open(`/templates/${template}`), "Run");
    const refused = await visitor.submit(form, { input: "Text", deck_color: "pink" });
    expect(refused.html).toContain("Choose a slide color.");
  });

  test("results from before the layouts show their text and no preview", async () => {
    const { id, visitor } = await newUser();
    const old = { title: "Old deck", slides: [{ title: "S", bullets: ["One"], notes: "" }] };
    const { data } = await service
      .from("runs")
      .insert(await pastRun(id, { output_json: old, output_text: "Old deck\n\n1. S\n- One" }))
      .select("id")
      .single()
      .throwOnError();
    const page = await visitor.open(`/runs/${data.id}`);
    expect(page.status).toBe(200);
    expect(page.html).toContain("1. S");
    expect(page.html).not.toContain('aria-label="Slides"');
    expect((await visitor.open("/runs")).html).toContain("Old deck");
  });

  test("the page opens before the model answers, and a second run has to wait", async () => {
    const { visitor } = await newUser();
    const slow = await newTemplate("ollama", "slow");
    const started = Date.now();
    const page = await submit(visitor, slow, "Take your time");
    expect(Date.now() - started).toBeLessThan(2_500);
    expect(page.html).toContain("Working on it.");

    const second = await submit(visitor, SEED_TEMPLATE, "Me too, and keep this text");
    expect(second.html).toContain("You already have a run in progress.");
    expect(second.html).toContain("Me too, and keep this text");

    const { row, html } = await finished(visitor, page);
    expect(row.status).toBe("done");
    // Model output is text, never markup.
    expect(html).toContain("From the &lt;b&gt;fake&lt;/b&gt; model");
    expect(html).not.toContain("Working on it.");
  });

  test("a run keeps the version it used after the template changes", async () => {
    const { visitor } = await newUser();
    const template = await newTemplate("mock", "mock-deck");
    const { row } = await finished(visitor, await submit(visitor, template, "First"));
    await service
      .rpc("save_prompt_version", {
        p_template_id: template,
        p_expected_version: 1,
        p_system_prompt: "Changed.",
        p_provider: "mock",
        p_model: "mock-deck",
        p_created_by: row.user_id,
      })
      .throwOnError();
    const { row: second } = await finished(visitor, await submit(visitor, template, "Second"));

    const { data } = await service
      .from("prompt_versions")
      .select("id, version")
      .in("id", [row.template_version_id, second.template_version_id])
      .order("version")
      .throwOnError();
    expect(data).toEqual([
      { id: row.template_version_id, version: 1 },
      { id: second.template_version_id, version: 2 },
    ]);
  });

  test("user input never reaches the system prompt", async () => {
    const { visitor } = await newUser();
    const secret = `input-${randomUUID()}`;
    const { row } = await finished(
      visitor,
      await submit(visitor, await newTemplate("ollama", "flaky"), secret),
    );
    // Invalid once, then valid: both attempts count.
    expect(row).toMatchObject({ status: "done", tokens_in: 200, tokens_out: 20 });

    const requests: { messages: { role: string; content: string }[] }[] = await fetch(
      `${inject("ollamaUrl")}/requests`,
    ).then((response) => response.json());
    const messages = requests
      .map((request) => request.messages)
      .filter((sent) => JSON.stringify(sent).includes(secret));
    expect(messages).toHaveLength(2);
    for (const [system, user] of messages) {
      expect(system).toMatchObject({ role: "system", content: expect.stringContaining("Be brief.") });
      expect(system.content).not.toContain(secret);
      expect(user).toMatchObject({ role: "user", content: expect.stringContaining(secret) });
    }
  });
});

describe("failures are readable", () => {
  test.each([
    ["ollama", "invalid", "invalid_output", "unusable answer twice", 200],
    ["ollama", "error", "unavailable", "busy or unavailable", null],
    ["anthropic", "any", "not_configured", SETUP_MESSAGE, null],
    ["gemini", "any", "not_configured", SETUP_MESSAGE, null],
  ])("%s with model %s: %s", async (provider, model, code, message, tokensIn) => {
    const { visitor } = await newUser();
    const template = await newTemplate(provider, model);
    const { row, html } = await finished(visitor, await submit(visitor, template, "Go"));
    expect(row).toMatchObject({ status: "failed", error: code, tokens_in: tokensIn });
    expect(html).toContain(message);
    expect(html).not.toContain("secret provider detail");
  });

  test("an interrupted run is closed and does not block the next one", async () => {
    const { id, visitor } = await newUser();
    const { data } = await service
      .from("runs")
      .insert(await pastRun(id, { status: "running", created_at: minutesAgo(5) }))
      .select("id")
      .single()
      .throwOnError();
    expect((await visitor.open(`/runs/${data.id}`)).html).toContain("Working on it.");

    await service.from("runs").update({ created_at: minutesAgo(7) }).eq("id", data.id).throwOnError();
    expect((await visitor.open(`/runs/${data.id}`)).html).toContain("The run was interrupted.");
    const page = await submit(visitor, SEED_TEMPLATE, "Again");
    expect((await finished(visitor, page)).row.status).toBe("done");
  });
});

describe("deliverables", () => {
  const emailsTo = async (address: string) => {
    const sent: SentEmail[] = await fetch(inject("resendUrl")).then((response) => response.json());
    return sent.filter((email) => email.to === address);
  };
  const slideCount = async (content: ArrayBuffer | Buffer) =>
    Object.keys((await JSZip.loadAsync(content)).files).filter((name) =>
      /^ppt\/slides\/slide\d+\.xml$/.test(name),
    ).length;

  test("the owner downloads the file and gets it once by email", async () => {
    const { visitor, email } = await newUser();
    const page = await submit(visitor, SEED_TEMPLATE, "Design is done.");
    const { row, html } = await finished(visitor, page);
    expect(row.status).toBe("done");
    expect(html).toContain("Download PowerPoint");
    expect(html.replaceAll("<!-- -->", "")).toContain(`Sent to ${email}.`);

    const { location } = await visitor.redirectFrom(`${page.path}/deck`);
    const download = await fetch(location!);
    expect(download.status).toBe(200);
    expect(download.headers.get("content-disposition")).toMatch(/attachment; *filename=.*\.pptx/);
    const content = Buffer.from(await download.arrayBuffer());
    expect(await slideCount(content)).toBe(6);

    const sent = await emailsTo(email);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain(row.output_text);
    expect(Buffer.from(sent[0].attachments[0].content, "base64").equals(content)).toBe(true);
  });

  test("the template's banner is on the cover", async () => {
    const { visitor } = await newUser();
    const template = await newTemplate("mock", "mock-deck");
    const banner = `${template}/banner.png`;
    const { error } = await service.storage.from("banners").upload(banner, PNG, { contentType: "image/png" });
    expect(error).toBeNull();
    await service.from("prompt_templates").update({ banner_path: banner }).eq("id", template).throwOnError();

    const { row } = await finished(visitor, await submit(visitor, template, "Go"));
    await service.from("prompt_templates").update({ banner_path: null }).eq("id", template).throwOnError();
    await service.storage.from("banners").remove([banner]);

    const { data: file } = await service.storage.from("decks").download(row.pptx_path!);
    const zip = await JSZip.loadAsync(await file!.arrayBuffer());
    expect(await zip.file("ppt/slides/slide1.xml")!.async("string")).toContain("<p:pic>");
    const [picture] = zip.file(/^ppt\/media\/.+/);
    expect(await picture.async("uint8array")).toEqual(PNG);
  });

  test("a refused email is shown as a failure, with the text and the file", async () => {
    const { visitor, email } = await newUser("refused");
    const page = await submit(visitor, SEED_TEMPLATE, "Design is done.");
    const { row, html } = await finished(visitor, page);
    expect(row).toMatchObject({ status: "failed", error: "email_failed" });
    expect(html).toContain("The email could not be sent.");
    expect(html).toContain("4. Next steps");
    expect(html).toContain("Download PowerPoint");
    expect(html).not.toContain("Sent to");
    expect(html).not.toContain("secret provider detail");
    expect(await emailsTo(email)).toEqual([]);
    expect((await visitor.open("/runs")).html).toContain("Failed");
  });

  test("nobody else reaches the file or the delivery", async () => {
    const [owner, other] = await Promise.all([newUser(), newUser()]);
    const page = await submit(owner.visitor, SEED_TEMPLATE, "Private");
    const { row } = await finished(owner.visitor, page);

    expect(await other.visitor.redirectFrom(`${page.path}/deck`)).toEqual({ status: 404, location: null });
    expect((await new Visitor().redirectFrom(`${page.path}/deck`)).location).toContain("/login");
    expect((await admin.redirectFrom(`${page.path}/deck`)).location).toContain("/decks/");

    const count = async (client: Awaited<ReturnType<typeof clientFor>>) =>
      (await client.from("deliveries").select().eq("run_id", row.id)).data?.length ?? 0;
    const ownerClient = await clientFor(owner.email, PASSWORD);
    expect(await count(ownerClient)).toBe(1);
    expect(await count(await clientFor(other.email, PASSWORD))).toBe(0);
    expect(await count(anonymousClient())).toBe(0);
    expect((await ownerClient.from("deliveries").update({ status: "failed" }).eq("run_id", row.id)).error).not.toBeNull();
    // Not even the owner gets past the page: the bucket has no policies.
    expect((await ownerClient.storage.from("decks").download(row.pptx_path!)).error).not.toBeNull();
  });

  test("a run without a file has no download", async () => {
    const { id, visitor } = await newUser();
    const { data } = await service.from("runs").insert(await pastRun(id)).select("id").single().throwOnError();
    expect((await visitor.open(`/runs/${data.id}`)).html).not.toContain("Download PowerPoint");
    expect((await visitor.redirectFrom(`/runs/${data.id}/deck`)).status).toBe(404);
  });
});

describe("changing integrations", () => {
  // These settings are shared by the whole file, whose tests run one after another.
  afterEach(() => saveTestIntegrations(service, inject("ollamaUrl")));

  test("the next run uses a new address, without a restart", async () => {
    const { visitor } = await newUser();
    const template = await newTemplate("ollama", "valid");
    const settings = "/admin/integrations/ollama";
    const removed = await admin.submit(admin.form(await admin.open(settings), "Remove"));
    expect(removed.html).toContain("Not set up");
    const { row } = await finished(visitor, await submit(visitor, template, "Go"));
    expect(row).toMatchObject({ status: "failed", error: "not_configured" });

    const address = `${inject("ollamaUrl")}/test`;
    const saved = await admin.submit(admin.form(await admin.open(settings), "Save"), { address });
    expect(saved.html).toContain("Saved. The next run uses it.");
    const next = await finished(visitor, await submit(visitor, template, "Go"));
    expect(next.row.status).toBe("done");
  });

  test("without Resend, runs finish and nothing is sent", async () => {
    const { visitor } = await newUser();
    await service.rpc("remove_integration", { p_id: "resend" }).throwOnError();
    const { row, html } = await finished(visitor, await submit(visitor, SEED_TEMPLATE, "Go"));
    expect(row.status).toBe("done");
    expect(html).toContain("Email is turned off on this server");
  });

  test("the test button reports what happened", async () => {
    const press = async (id: string, values = {}) =>
      (await admin.submit(admin.form(await admin.open(`/admin/integrations/${id}`), "Test connection"), values)).html;
    expect(await press("ollama", { model: "check" })).toContain("It works. check answered in ");
    const failure = await press("ollama", { model: "error" });
    expect(failure).toContain("The service did not answer.");
    expect(failure).not.toContain("secret provider detail");
    expect(await press("resend")).toContain("A test email is on its way to admin@example.com.");
  });
});

describe("switching a template's provider", () => {
  test("applies to the next run, not to one already submitted", async () => {
    const { visitor } = await newUser();
    const template = await newTemplate("ollama", "slow");
    const page = await submit(visitor, template, "Before");

    const form = admin.form(await admin.open(`/admin/templates/${template}`), "Save changes");
    const switched = { name: "Switched", active: "on", system_prompt: "Be brief.", provider: "mock", model: "mock-deck" };
    expect((await admin.submit(form, switched)).html).toContain("Saved as version 2.");
    expect((await runRow(page)).finished_at).toBeNull();

    const before = await finished(visitor, page);
    const after = await finished(visitor, await submit(visitor, template, "After"));
    // The two providers answer differently.
    expect(before.row.output_text).toContain("Fake deck");
    expect(after.row.output_text).toContain("Next steps");

    const usage = (await admin.open("/admin/usage")).html;
    const rows = (usage.match(/<tr[\s\S]*?<\/tr>/g) ?? []).filter((row) => row.includes(`/admin/templates/${template}`));
    expect(rows).toHaveLength(2);
    expect(rows.join()).toContain("ollama / slow");
    expect(rows.join()).toContain("mock / mock-deck");
  });
});

describe("limits", () => {
  test("empty and oversized input is refused", async () => {
    const { visitor } = await newUser();
    expect((await submit(visitor, SEED_TEMPLATE, " \r\n ")).html).toContain("Type your instructions first.");
    const long = await submit(visitor, SEED_TEMPLATE, "a".repeat(4_001));
    expect(long.html).toContain("Keep your instructions within 4,000 characters.");
    expect(long.html).toContain("a".repeat(4_001));
  });

  test("the 21st run in 24 hours is refused", async () => {
    const { id, visitor } = await newUser();
    const row = await pastRun(id, { created_at: minutesAgo(23 * 60) });
    await service.from("runs").insert(Array(20).fill(row)).throwOnError();
    expect((await submit(visitor, SEED_TEMPLATE, "One more")).html).toContain("limit of 20 runs");

    await service.from("runs").update({ created_at: minutesAgo(25 * 60) }).eq("user_id", id).throwOnError();
    const page = await submit(visitor, SEED_TEMPLATE, "Next day");
    expect((await finished(visitor, page)).row.status).toBe("done");
  });

  test("the database allows one active run per user", async () => {
    const { id } = await newUser();
    const row = await pastRun(id, { status: "queued" });
    const results = await Promise.all([1, 2, 3].map(() => service.from("runs").insert(row)));
    expect(results.filter((result) => result.error === null)).toHaveLength(1);
    expect(results.filter((result) => result.error?.code === "23505")).toHaveLength(2);
  });

  test("a template deactivated in the meantime does not run", async () => {
    const { id, visitor } = await newUser();
    const template = await newTemplate("mock", "mock-deck");
    const form = visitor.form(await visitor.open(`/templates/${template}`), "Run");
    await service.from("prompt_templates").update({ active: false }).eq("id", template).throwOnError();
    // The form is refused; the page behind it is gone too.
    await visitor.submit(form, { input: "Too late" });
    const { data } = await service.from("runs").select("id").eq("user_id", id).throwOnError();
    expect(data).toEqual([]);
  });
});

describe("privacy", () => {
  test("only the owner and admins can open a run, and the history is personal", async () => {
    const [owner, other] = await Promise.all([newUser(), newUser()]);
    const page = await submit(owner.visitor, SEED_TEMPLATE, "Private words");
    await finished(owner.visitor, page);

    const denied = await other.visitor.open(page.path);
    expect(denied.status).toBe(404);
    expect(denied.html).not.toContain("Private words");
    expect((await new Visitor().open(page.path)).path).toBe("/login");
    expect((await admin.open(page.path)).html).toContain("Private words");
    for (const visitor of [other.visitor, admin]) {
      expect((await visitor.open("/runs")).html).not.toContain(page.path);
    }
  });

  test("the history has pages", async () => {
    const { id, visitor } = await newUser();
    const rows = await Promise.all(
      Array.from({ length: 21 }, (_, index) =>
        pastRun(id, { input: `Entry ${index}.`, created_at: minutesAgo(3_000 + index) }),
      ),
    );
    await service.from("runs").insert(rows).throwOnError();
    const first = (await visitor.open("/runs")).html;
    expect(first).toContain("Entry 0.");
    expect(first).not.toContain("Entry 20.");
    expect(first).toContain("Older");
    const second = (await visitor.open("/runs?page=2")).html;
    expect(second).toContain("Entry 20.");
    expect(second).not.toContain("Older");
    expect((await visitor.open("/runs?page=nonsense")).status).toBe(200);
  });

  test("people are told when their text leaves for an external provider", async () => {
    const { visitor } = await newUser();
    const notice = "sent to an external AI provider";
    const external = await newTemplate("gemini", "gemini-helium");
    expect((await visitor.open(`/templates/${external}`)).html).toContain(notice);
    expect((await visitor.open(`/templates/${SEED_TEMPLATE}`)).html).not.toContain(notice);
  });
});
