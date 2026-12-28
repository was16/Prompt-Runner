import { afterAll, beforeAll, expect, test } from "vitest";

import {
  anonymousClient,
  clientFor,
  createUser,
  deleteUsers,
  PASSWORD,
  readSecret,
  SEED_PASSWORD,
  service,
} from "./supabase";
import { Visitor } from "./visitor";

// OpenAI only: runs.test.ts uses the other integrations at the same time.
const PATH = "/admin/integrations/openai";
// The ending marks it as ours; see global-setup.ts.
const KEY = "sk-first-secret-value-test";
const NEW_KEY = "sk-second-secret-value-test";

const admin = new Visitor();
const user = new Visitor();
let email: string;

beforeAll(async () => {
  ({ email } = await createUser("integrations"));
  await Promise.all([admin.signIn("admin@example.com", SEED_PASSWORD), user.signIn(email, PASSWORD)]);
});
afterAll(async () => {
  await service.rpc("remove_integration", { p_id: "openai" });
  await deleteUsers(email);
});

const save = async (key: string) => admin.submit(admin.form(await admin.open(PATH), "Save"), { key });

test("a key is saved encrypted, replaced and removed, and never shown", async () => {
  expect((await admin.open("/admin/templates/new")).html).toContain("OpenAI, not set up");

  const saved = await save(KEY);
  expect(saved.html).toContain("Saved. The next run uses it.");
  expect(saved.html).toContain("…test");
  expect(saved.html).toContain("admin@example.com");
  expect(await readSecret("openai")).toEqual({ secret: KEY, sender: null });
  expect((await admin.open("/admin/templates/new")).html).not.toContain("OpenAI, not set up");

  await save(NEW_KEY);
  expect((await readSecret("openai"))?.secret).toBe(NEW_KEY);

  const pages = await Promise.all([PATH, "/admin/integrations"].map((path) => admin.open(path)));
  for (const { html } of [saved, ...pages]) expect(html).not.toContain("secret-value");
  const { data: row } = await service.from("integrations").select().eq("id", "openai").single();
  expect(JSON.stringify(row)).not.toContain("secret-value");

  const removed = await admin.submit(admin.form(await admin.open(PATH), "Remove"));
  expect(removed.html).toContain("Not set up");
  expect(await readSecret("openai")).toBeNull();
});

test("two first saves at once leave one working key", async () => {
  await service.rpc("remove_integration", { p_id: "openai" }).throwOnError();
  const form = admin.form(await admin.open(PATH), "Save");
  await Promise.all([KEY, NEW_KEY].map((key) => admin.submit(form, { key })));
  expect([KEY, NEW_KEY]).toContain((await readSecret("openai"))?.secret);
  await service.rpc("remove_integration", { p_id: "openai" }).throwOnError();
  expect(await readSecret("openai")).toBeNull();
});

test("a refused key is not sent back to the browser", async () => {
  const { html } = await save("sk refused-value test");
  expect(html).toContain("spaces or special characters");
  expect(html).not.toContain("refused-value");
});

test("only admins reach the page and its actions", async () => {
  for (const path of ["/admin/integrations", PATH]) {
    expect((await user.open(path)).status).toBe(404);
    expect((await new Visitor().open(path)).path).toBe("/login");
  }
  expect((await admin.open("/admin/integrations/unknown")).status).toBe(404);

  const form = admin.form(await admin.open(PATH), "Save");
  expect((await user.submit(form, { key: "sk-forged-by-a-user-test" })).status).toBe(404);
  expect((await readSecret("openai"))?.secret).not.toBe("sk-forged-by-a-user-test");
});

test("browser roles cannot use the table or the functions", async () => {
  for (const client of [anonymousClient(), await clientFor(email, PASSWORD), await clientFor("admin@example.com", SEED_PASSWORD)]) {
    expect((await client.from("integrations").select()).error).not.toBeNull();
    expect((await client.rpc("read_integration", { p_id: "ollama" })).error).not.toBeNull();
    expect((await client.rpc("remove_integration", { p_id: "ollama" })).error).not.toBeNull();
    const values = { p_id: "openai", p_secret: "x", p_hint: "x", p_sender: "", p_updated_by: "" };
    expect((await client.rpc("save_integration", values)).error).not.toBeNull();
  }
});
