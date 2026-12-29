import { afterAll, beforeAll, expect, test } from "vitest";

import { PNG } from "../images";
import {
  anonymousClient,
  clientFor,
  createUser,
  deleteUsers,
  PASSWORD,
  SEED_PASSWORD,
  service,
} from "./supabase";

type Client = ReturnType<typeof anonymousClient>;

const PERMISSION_DENIED = "42501";
const prompt = { p_system_prompt: "First", p_provider: "mock", p_model: "mock-deck" };

let author: { id: string; email: string };
let templateId: string;
let asUser: Client;
let asAdmin: Client;

const save = (expected: number, text: string, client: Client = service) =>
  client.rpc("save_prompt_version", {
    ...prompt,
    p_template_id: templateId,
    p_expected_version: expected,
    p_system_prompt: text,
    p_created_by: author.id,
  });

const versions = async () => {
  const { data } = await service
    .from("prompt_versions")
    .select("id, version, system_prompt, created_by")
    .eq("template_id", templateId)
    .order("version")
    .throwOnError();
  return data;
};

beforeAll(async () => {
  author = await createUser("author");
  [asUser, asAdmin] = await Promise.all([
    clientFor(author.email, PASSWORD),
    clientFor("admin@example.com", SEED_PASSWORD),
  ]);
  const { data } = await service
    .rpc("create_prompt_template", { ...prompt, p_name: "Version test", p_created_by: author.id })
    .throwOnError();
  templateId = data;
});

afterAll(async () => {
  // Versions cannot be deleted, so the template stays behind, inactive.
  if (templateId) await service.from("prompt_templates").update({ active: false }).eq("id", templateId);
  await deleteUsers(author.email);
});

test("saves number the versions and move the template forward", async () => {
  expect((await save(1, "Second")).data).toBe(2);
  expect((await versions()).map((row) => [row.version, row.system_prompt])).toEqual([
    [1, "First"],
    [2, "Second"],
  ]);
  const { data } = await service
    .from("prompt_templates")
    .select("current_version_id")
    .eq("id", templateId)
    .single()
    .throwOnError();
  expect(data.current_version_id).toBe((await versions())[1].id);
});

test("an unchanged save adds nothing", async () => {
  const before = await versions();
  const { data, error } = await save(before.length, before.at(-1)!.system_prompt);
  expect(error).toBeNull();
  expect(data).toBeNull();
  expect(await versions()).toEqual(before);
});

test("only one of several simultaneous saves wins", async () => {
  const current = (await versions()).length;
  const results = await Promise.all(["A", "B", "C", "D"].map((text) => save(current, text)));
  expect(results.filter((result) => result.data === current + 1)).toHaveLength(1);
  expect(results.filter((result) => result.error?.code === "PT409")).toHaveLength(3);
  expect(await versions()).toHaveLength(current + 1);
});

test("a missing template is reported", async () => {
  const { error } = await service.rpc("save_prompt_version", {
    ...prompt,
    p_template_id: crypto.randomUUID(),
    p_expected_version: 1,
    p_created_by: author.id,
  });
  expect(error?.code).toBe("PT404");
});

test("nobody can change or delete a version, not even the secret key", async () => {
  const [first] = await versions();
  for (const client of [service, asAdmin, asUser]) {
    const updated = await client.from("prompt_versions").update({ model: "x" }).eq("id", first.id);
    expect(updated.error?.code).toBe(PERMISSION_DENIED);
    const deleted = await client.from("prompt_versions").delete().eq("id", first.id);
    expect(deleted.error?.code).toBe(PERMISSION_DENIED);
  }
});

test("browsers cannot call the save functions", async () => {
  for (const client of [anonymousClient(), asUser, asAdmin]) {
    expect((await save(1, "Forged", client)).error?.code).toBe(PERMISSION_DENIED);
    const created = await client.rpc("create_prompt_template", {
      ...prompt,
      p_name: "Forged",
      p_created_by: author.id,
    });
    expect(created.error?.code).toBe(PERMISSION_DENIED);
  }
});

test("details are saved only together with the prompt", async () => {
  const current = (await versions()).length;
  const save = (expected: number, name: string, client: Client = service) =>
    client.rpc("save_template", {
      ...prompt,
      p_template_id: templateId,
      p_expected_version: expected,
      p_name: name,
      p_description: "",
      p_active: true,
      p_deck_color: "red",
      p_deck_font: "arial",
      p_system_prompt: "Together",
      p_created_by: author.id,
    });
  const nameOf = async () =>
    (await service.from("prompt_templates").select("name").eq("id", templateId).single()).data!.name;

  expect((await save(current + 5, "Stale")).error?.code).toBe("PT409");
  expect(await nameOf()).toBe("Version test");
  expect((await save(current, "Renamed")).data).toBe(current + 1);
  expect(await nameOf()).toBe("Renamed");
  for (const client of [anonymousClient(), asUser, asAdmin]) {
    expect((await save(current + 1, "Forged", client)).error?.code).toBe(PERMISSION_DENIED);
  }
});

test("the banner bucket is closed to browsers and refuses other types", async () => {
  const path = `${templateId}/test.png`;
  const upload = (client: Client, contentType: string) =>
    client.storage.from("banners").upload(path, PNG, { contentType });

  expect((await upload(service, "image/webp")).error).not.toBeNull();
  expect((await upload(service, "image/png")).error).toBeNull();
  for (const client of [anonymousClient(), asUser, asAdmin]) {
    expect((await upload(client, "image/png")).error).not.toBeNull();
    expect((await client.storage.from("banners").download(path)).error).not.toBeNull();
    expect((await client.storage.from("banners").list(templateId)).data ?? []).toEqual([]);
  }
  await service.storage.from("banners").remove([path]);
});

test("deleting an author keeps their versions", async () => {
  const before = await versions();
  await deleteUsers(author.email);
  const after = await versions();
  expect(after).toHaveLength(before.length);
  expect(after.every((row) => row.created_by === null)).toBe(true);
});
