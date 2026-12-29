import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { PNG, WEBP } from "../images";
import { createUser, deleteUsers, PASSWORD, SEED_PASSWORD, service } from "./supabase";
import { type Page, Visitor } from "./visitor";

const admin = new Visitor();
const member = new Visitor();
const name = `Page test ${randomUUID()}`;
const created: string[] = [];
let memberEmail: string;
let id: string;
let editPath: string;
let publicPath: string;

const prompt = { system_prompt: "Secret <b>instructions</b>", provider: "mock", model: "mock-deck" };
/** The hidden color and font fields come from the page, as in a browser. */
const details = { name, description: "What it does", active: "on" };
const png = (bytes: Uint8Array<ArrayBuffer> = PNG) => new File([bytes], "banner.png", { type: "image/png" });

const bannerUrl = (page: Page) =>
  /<img[^>]*\ssrc="([^"]+)"/.exec(page.html)?.[1].replaceAll("&amp;", "&");

async function submitEdit(button: string, values: Record<string, string | File>, visitor = admin) {
  const form = admin.form(await admin.open(editPath), button);
  return visitor.submit(form, values);
}

async function createTemplate(templateName: string) {
  const page = await admin.open("/admin/templates/new");
  const result = await admin.submit(admin.form(page, "Create template"), { ...prompt, name: templateName });
  const newId = /^\/admin\/templates\/([0-9a-f-]{36})$/.exec(result.path)?.[1];
  if (newId) created.push(newId);
  return { page: result, id: newId };
}

const countVersions = async () => {
  const { count } = await service
    .from("prompt_versions")
    .select("*", { count: "exact", head: true })
    .eq("template_id", id)
    .throwOnError();
  return count;
};

const storedFiles = async () => {
  const { data } = await service.storage.from("banners").list(id);
  return data?.map((file) => file.name) ?? [];
};

beforeAll(async () => {
  memberEmail = (await createUser("member")).email;
  await Promise.all([
    admin.signIn("admin@example.com", SEED_PASSWORD),
    member.signIn(memberEmail, PASSWORD),
  ]);
  const template = await createTemplate(name);
  id = template.id!;
  editPath = `/admin/templates/${id}`;
  publicPath = `/templates/${id}`;
});

afterAll(async () => {
  // Versions cannot be deleted, so the templates stay behind, inactive.
  for (const templateId of created) {
    await service
      .from("prompt_templates")
      .update({ active: false, banner_path: null })
      .eq("id", templateId);
  }
  const files = await storedFiles();
  if (files.length > 0) await service.storage.from("banners").remove(files.map((file) => `${id}/${file}`));
  await deleteUsers(memberEmail);
});

test("a new template is listed for admins and users", async () => {
  expect((await admin.open("/admin/templates")).html).toContain(name);
  expect((await member.open("/")).html).toContain(name);
  expect(await member.open(publicPath)).toMatchObject({ status: 200 });
});

test("an invalid new template keeps what was typed", async () => {
  const page = await admin.open("/admin/templates/new");
  const result = await admin.submit(admin.form(page, "Create template"), {
    ...prompt,
    system_prompt: "A long prompt I do not want to lose",
    name: " ",
  });
  expect(result.html).toContain("Enter a name.");
  expect(result.html).toContain("A long prompt I do not want to lose");
});

describe("prompt versions", () => {
  test("saving adds a version and keeps the old one in the history", async () => {
    const before = (await countVersions())!;
    const page = await submitEdit("Save changes", { ...details, ...prompt, system_prompt: "Changed\r\nprompt" });
    expect(page.html).toContain(`Saved as version ${before + 1}.`);
    const reloaded = await admin.open(editPath);
    expect(reloaded.html).toContain("Secret &lt;b&gt;instructions&lt;/b&gt;");
    expect(await countVersions()).toBe(before + 1);
  });

  test("details, banner and unchanged prompts add no version", async () => {
    await submitEdit("Save changes", { ...details, ...prompt, system_prompt: "Two\r\nlines" });
    const before = await countVersions();
    const same = await submitEdit("Save changes", { ...details, ...prompt, system_prompt: "Two\r\nlines" });
    expect(same.html).toContain("Changes saved.");
    const changed = { ...details, ...prompt, system_prompt: "Two\nlines", deck_color: "teal", deck_font: "figtree" };
    expect((await submitEdit("Save changes", changed)).html).toContain("Changes saved.");
    const { data } = await service
      .from("prompt_templates")
      .select("description, deck_color, deck_font")
      .eq("id", id)
      .single();
    expect(data).toEqual({ description: "What it does", deck_color: "teal", deck_font: "figtree" });
    expect((await member.open(publicPath)).html).toContain("What it does");
    const unknown = await submitEdit("Save changes", { ...changed, deck_color: "pink" });
    expect(unknown.html).toContain("Choose a slide color.");
    expect((await submitEdit("Upload banner", { banner: png() })).html).toContain("Banner saved.");
    expect(await countVersions()).toBe(before);
  });

  test("the second of two admins editing the same version is warned", async () => {
    const stale = admin.form(await admin.open(editPath), "Save changes");
    await submitEdit("Save changes", { ...details, ...prompt, system_prompt: `First admin ${randomUUID()}` });
    const before = await countVersions();
    const page = await admin.submit(stale, {
      ...details,
      ...prompt,
      name: "Second admin's name",
      system_prompt: "Second admin's text",
    });
    expect(page.html).toContain("Someone else saved a newer version");
    expect(page.html).toContain("Second admin&#x27;s text");
    expect(await countVersions()).toBe(before);
    const { data } = await service.from("prompt_templates").select("name").eq("id", id).single();
    expect(data!.name).toBe(name);
  });
});

describe("banner", () => {
  test("is shown to users, and replacing it deletes the old file", async () => {
    await submitEdit("Upload banner", { banner: png() });
    const [first] = await storedFiles();
    const url = bannerUrl(await member.open(publicPath))!;
    expect(url).toContain(first);
    const image = await fetch(url);
    expect(image.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(PNG);

    await submitEdit("Upload banner", { banner: png() });
    const files = await storedFiles();
    expect(files).toHaveLength(1);
    expect(files).not.toContain(first);
    expect(bannerUrl(await member.open(publicPath))).toContain(files[0]);
  });

  test("refuses other types and large files, and keeps the current one", async () => {
    await submitEdit("Upload banner", { banner: png() });
    const before = await storedFiles();
    const renamed = await submitEdit("Upload banner", { banner: png(WEBP) });
    expect(renamed.html).toContain("Use a PNG or JPEG image.");

    const large = new Uint8Array(2 * 1024 * 1024 + 1);
    large.set(PNG);
    const tooLarge = await submitEdit("Upload banner", { banner: png(large) });
    expect(tooLarge.html).toContain("The image is too large.");
    const atLimit = await submitEdit("Upload banner", { banner: png(large.slice(0, -1)) });
    expect(atLimit.html).toContain("Banner saved.");
    expect(before).toHaveLength(1);
    expect(await storedFiles()).toHaveLength(1);
  });

  test("can be removed", async () => {
    await submitEdit("Upload banner", { banner: png() });
    await submitEdit("Remove banner", {});
    expect(await storedFiles()).toEqual([]);
    expect(bannerUrl(await member.open(publicPath))).toBeUndefined();
  });
});

describe("access", () => {
  test("inactive templates are hidden from everyone on the public pages", async () => {
    const hiddenName = `Hidden ${randomUUID()}`;
    const hidden = await createTemplate(hiddenName);
    const form = admin.form(hidden.page, "Save changes");
    // An unchecked checkbox is not submitted at all.
    expect((await admin.submit(form, { ...prompt, name: hiddenName })).html).toContain("Changes saved.");
    for (const visitor of [admin, member]) {
      expect((await visitor.open(`/templates/${hidden.id}`)).status).toBe(404);
      expect((await visitor.open("/")).html).not.toContain(hiddenName);
    }
    expect((await admin.open("/admin/templates")).html).toContain(hiddenName);
  });

  test.each(["/templates/not-an-id", `/templates/${randomUUID()}`])("%s is a 404", async (path) => {
    expect((await member.open(path)).status).toBe(404);
  });

  test("non-admins get a 404 on every admin page", async () => {
    for (const path of ["/admin/templates", "/admin/templates/new", editPath]) {
      const page = await member.open(path);
      expect(page.status).toBe(404);
      expect(page.html).not.toContain(name);
    }
  });

  test("the public page never contains the system prompt", async () => {
    const secret = `secret-${randomUUID()}`;
    await submitEdit("Save changes", { ...details, ...prompt, system_prompt: secret });
    expect((await admin.open(editPath)).html).toContain(secret);
    expect((await member.open(publicPath)).html).not.toContain(secret);
  });

  test("non-admins cannot call any action", async () => {
    await submitEdit("Upload banner", { banner: png() });
    const state = async () => ({
      versions: await countVersions(),
      files: await storedFiles(),
      template: (await service.from("prompt_templates").select().eq("id", id).single()).data,
    });
    const before = await state();

    const attempts: [string, Record<string, string | File>][] = [
      ["Save changes", { ...details, ...prompt, name: "Forged", system_prompt: "Forged" }],
      ["Upload banner", { banner: png() }],
      ["Remove banner", {}],
    ];
    for (const [button, values] of attempts) {
      expect((await submitEdit(button, values, member)).status, button).toBe(404);
    }
    const newForm = admin.form(await admin.open("/admin/templates/new"), "Create template");
    const forged = `Forged ${randomUUID()}`;
    expect((await member.submit(newForm, { ...prompt, name: forged })).status).toBe(404);

    expect(await state()).toEqual(before);
    const { data } = await service.from("prompt_templates").select().eq("name", forged).throwOnError();
    expect(data).toEqual([]);
  });
});
