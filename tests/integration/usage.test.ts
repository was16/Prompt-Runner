import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, expect, test } from "vitest";

import { anonymousClient, clientFor, createUser, deleteUsers, PASSWORD, SEED_PASSWORD, service } from "./supabase";
import { Visitor } from "./visitor";

const ADMIN_ID = "00000000-0000-4000-8000-000000000001";
// Far in the past, so no other run changes these totals.
const MONTH = "2001-03";
const PATH = `/admin/usage?month=${MONTH}`;

const admin = new Visitor();
let owner: { id: string; email: string };
let template: string;
let versions: { paid: string; unlisted: string };
const name = `Usage test ${randomUUID()}`;

const run = (change: object) => ({
  user_id: owner.id,
  template_version_id: versions.paid,
  template_name: "Name at that time",
  input: "Words nobody else should read",
  status: "done",
  tokens_in: 0,
  tokens_out: 0,
  cost_estimate: 0,
  created_at: "2001-03-10T12:00:00Z",
  ...change,
});

/** The text of a table row or tile, without markup. */
const plain = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const rows = (html: string) => (html.match(/<tr[\s\S]*?<\/tr>/g) ?? []).map(plain);

beforeAll(async () => {
  owner = await createUser("usage");
  await admin.signIn("admin@example.com", SEED_PASSWORD);
  const prompt = { p_system_prompt: "Be brief.", p_created_by: ADMIN_ID };
  template = (
    await service
      .rpc("create_prompt_template", { ...prompt, p_name: name, p_provider: "openai", p_model: "gpt-6-luna" })
      .throwOnError()
  ).data;
  await service
    .rpc("save_prompt_version", {
      ...prompt,
      p_template_id: template,
      p_expected_version: 1,
      p_provider: "gemini",
      p_model: "unlisted-model",
    })
    .throwOnError();
  const { data } = await service
    .from("prompt_versions")
    .select("id")
    .eq("template_id", template)
    .order("version")
    .throwOnError();
  versions = { paid: data[0].id, unlisted: data[1].id };

  // More than the API returns at once, so adding up in the app would be wrong.
  const many = Array.from({ length: 1_100 }, () => run({ tokens_in: 10, tokens_out: 20, cost_estimate: 0.01 }));
  await service.from("runs").insert(many).throwOnError();
  await service
    .from("runs")
    .insert([
      run({ created_at: "2001-03-01T00:00:00Z", tokens_in: 1, cost_estimate: 1 }),
      run({ created_at: "2001-03-31T23:59:59.999Z", tokens_in: 1, cost_estimate: 1 }),
      run({ created_at: "2001-02-28T23:59:59.999Z", tokens_in: 700, cost_estimate: 7 }),
      run({ created_at: "2001-04-01T00:00:00Z", tokens_in: 900, cost_estimate: 9 }),
      run({ template_version_id: versions.unlisted, tokens_in: 5, tokens_out: 6, cost_estimate: null, created_at: "2001-03-31T10:00:00Z" }),
      run({ status: "failed", error: "unavailable", tokens_in: null, tokens_out: null, cost_estimate: null, created_at: "2001-03-31T11:00:00Z" }),
      run({ status: "failed", error: "not_configured", tokens_in: null, tokens_out: null, cost_estimate: null, created_at: "2001-03-31T12:00:00Z" }),
      run({ status: "running", tokens_in: null, tokens_out: null, cost_estimate: null, created_at: "2001-03-31T13:00:00Z" }),
    ])
    .throwOnError();
});

afterAll(async () => {
  await deleteUsers(owner.email);
  await service.from("prompt_templates").update({ active: false }).eq("id", template);
});

test("adds up a month with more than 1,000 runs, to the last instant", async () => {
  const { html } = await admin.open(PATH);
  const text = plain(html);
  expect(text).toContain("Usage in March 2001");
  expect(text).toContain("Runs 1,106");
  expect(text).toContain("Failed 2");
  expect(text).toContain("Tokens in 11,007");
  expect(text).toContain("Tokens out 22,006");
  expect(text).toContain("Estimated cost $13.00");
  // The run without a provider and the one in progress are not unknown.
  expect(text).toContain("2 runs have an unknown cost and are not in the total.");
});

test("shows each model of a template, and the months before", async () => {
  const table = rows((await admin.open(PATH)).html);
  expect(table).toContainEqual(expect.stringMatching(new RegExp(`${name} openai / gpt-6-luna 1,105 11,002 / 22,000 \\$13.00 \\+ 1 unknown`)));
  expect(table).toContainEqual(expect.stringMatching(new RegExp(`${name} gemini / unlisted-model 1 5 / 6 Unknown`)));
  expect(table).toContainEqual(expect.stringContaining("March 2001 1,106 11,007 / 22,006 $13.00 + 2 unknown"));
  expect(table).toContainEqual(expect.stringContaining("February 2001 1 700 / 0 $7.00"));
  expect(table).toContainEqual(expect.stringContaining("April 2000 0 0 / 0 $0.00"));
  expect(table.join()).not.toContain("April 2001");
});

test("lists the runs without anyone's instructions", async () => {
  const first = (await admin.open(PATH)).html;
  const table = rows(first);
  const at = (time: string) => table.find((row) => row.includes(time));
  expect(at("10:00 AM")).toMatch(/Name at that time unlisted-model Done 5 \/ 6 Unknown/);
  expect(at("11:00 AM")).toMatch(/Failed – Not reported/);
  expect(at("12:00 PM")).toMatch(/Failed – \$0\.00/);
  expect(at("1:00 PM")).toMatch(/Running – In progress/);
  expect(at("10:00 AM")).toContain(owner.email);
  expect(first).not.toContain("Words nobody else should read");
  expect(first).toContain("Older");
  expect(first).not.toContain("Newer");

  const last = (await admin.open(`${PATH}&page=23`)).html;
  expect(rows(last).filter((row) => row.includes("Name at that time"))).toHaveLength(6);
  expect(last).not.toContain("Older");
});

test("odd addresses still work", async () => {
  const current = new Date().toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  for (const month of ["2999-01", "nonsense"]) {
    expect(plain((await admin.open(`/admin/usage?month=${month}`)).html)).toContain(`Usage in ${current}`);
  }
  expect((await admin.open("/admin/usage?month=2000-06")).html).toContain("There were no runs in this month.");
});

test("only admins see it, and browsers cannot call the functions", async () => {
  const visitor = new Visitor();
  await visitor.signIn(owner.email, PASSWORD);
  expect((await visitor.open(PATH)).status).toBe(404);
  expect((await new Visitor().open(PATH)).path).toBe("/login");

  const range = { p_from: "2001-03-01T00:00:00Z", p_to: "2001-04-01T00:00:00Z" };
  for (const client of [anonymousClient(), await clientFor(owner.email, PASSWORD), await clientFor("admin@example.com", SEED_PASSWORD)]) {
    expect((await client.rpc("usage_by_template", range)).error).not.toBeNull();
    expect((await client.rpc("usage_by_month", range)).error).not.toBeNull();
  }
});
