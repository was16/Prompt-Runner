import { afterAll, beforeAll, describe, expect, test } from "vitest";

import {
  anonymousClient,
  clientFor,
  createUser,
  deleteUsers,
  PASSWORD,
  SEED_PASSWORD,
  service,
  uniqueEmail,
} from "./supabase";

type Client = ReturnType<typeof anonymousClient>;

const TABLES = ["profiles", "prompt_templates", "prompt_versions", "runs"] as const;
const PERMISSION_DENIED = "42501";

let ana: { id: string; email: string };
let ben: { id: string; email: string };
let asAna: Client;
let asAdmin: Client;
let anaRun: string;
let benRun: string;
let versionId: string;
let hiddenTemplate: string;

beforeAll(async () => {
  [ana, ben] = await Promise.all([createUser("ana"), createUser("ben")]);

  const version = await service.from("prompt_versions").select("id").limit(1).single().throwOnError();
  versionId = version.data.id;
  const run = (userId: string) => ({
    user_id: userId,
    template_version_id: versionId,
    template_name: "Project status deck",
    input: "Fictional update",
  });
  const runs = await service
    .from("runs")
    .insert([run(ana.id), run(ben.id)])
    .select("id, user_id")
    .throwOnError();
  anaRun = runs.data.find((row) => row.user_id === ana.id)!.id;
  benRun = runs.data.find((row) => row.user_id === ben.id)!.id;

  const template = await service
    .from("prompt_templates")
    .insert({ name: "Hidden template", active: false })
    .select("id")
    .single()
    .throwOnError();
  hiddenTemplate = template.data.id;

  [asAna, asAdmin] = await Promise.all([
    clientFor(ana.email, PASSWORD),
    clientFor("admin@example.com", SEED_PASSWORD),
  ]);
});

afterAll(async () => {
  if (hiddenTemplate) await service.from("prompt_templates").delete().eq("id", hiddenTemplate);
  await deleteUsers(ana.email, ben.email);
});

describe("public sign-up is closed", () => {
  test("a non-invited email cannot sign up", async () => {
    const email = uniqueEmail("stranger");
    const { error } = await anonymousClient().auth.signUp({ email, password: PASSWORD });
    expect(error?.code).toBe("signup_disabled");
    const { data } = await service.from("profiles").select().eq("email", email).throwOnError();
    expect(data).toEqual([]);
  });

  test("a one-time code does not create an account", async () => {
    const email = uniqueEmail("stranger");
    const { error } = await anonymousClient().auth.signInWithOtp({ email });
    expect(error).not.toBeNull();
    const { data } = await service.from("profiles").select().eq("email", email).throwOnError();
    expect(data).toEqual([]);
  });
});

describe("reading", () => {
  test.each(TABLES)("signed-out visitors cannot read %s", async (table) => {
    const { error } = await anonymousClient().from(table).select();
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  test("a user sees only their own runs", async () => {
    const { data } = await asAna.from("runs").select("id").throwOnError();
    expect(data).toEqual([{ id: anaRun }]);
    const other = await asAna.from("runs").select("id").eq("id", benRun).throwOnError();
    expect(other.data).toEqual([]);
  });

  test("a user sees only their own profile", async () => {
    const { data } = await asAna.from("profiles").select("email").throwOnError();
    expect(data).toEqual([{ email: ana.email }]);
  });

  test("a user sees active templates but no prompt versions", async () => {
    const templates = await asAna.from("prompt_templates").select("id, active").throwOnError();
    expect(templates.data.length).toBeGreaterThan(0);
    expect(templates.data.every((template) => template.active)).toBe(true);
    const versions = await asAna.from("prompt_versions").select("id").throwOnError();
    expect(versions.data).toEqual([]);
  });

  test("an admin sees everything", async () => {
    const runs = await asAdmin.from("runs").select("id").in("id", [anaRun, benRun]).throwOnError();
    expect(runs.data).toHaveLength(2);
    const profiles = await asAdmin
      .from("profiles")
      .select("email")
      .in("email", [ana.email, ben.email])
      .throwOnError();
    expect(profiles.data).toHaveLength(2);
    const versions = await asAdmin.from("prompt_versions").select("id").eq("id", versionId).throwOnError();
    expect(versions.data).toHaveLength(1);
    const hidden = await asAdmin.from("prompt_templates").select("id").eq("id", hiddenTemplate).throwOnError();
    expect(hidden.data).toHaveLength(1);
  });
});

describe("writing", () => {
  test("a user cannot make themselves an admin", async () => {
    const { error } = await asAna.from("profiles").update({ role: "admin" }).eq("user_id", ana.id);
    expect(error?.code).toBe(PERMISSION_DENIED);

    // Users can edit their own metadata, so it must have no effect on the role.
    await asAna.auth.updateUser({ data: { role: "admin" } });
    const { data } = await service.from("profiles").select("role").eq("user_id", ana.id).single().throwOnError();
    expect(data.role).toBe("user");
  });

  test("nobody writes runs directly, admins included", async () => {
    const row = {
      user_id: ana.id,
      template_version_id: versionId,
      template_name: "Forged",
      input: "Forged",
    };
    for (const client of [asAna, asAdmin]) {
      const inserted = await client.from("runs").insert(row);
      expect(inserted.error?.code).toBe(PERMISSION_DENIED);
      const updated = await client.from("runs").update({ cost_estimate: 0 }).eq("id", anaRun);
      expect(updated.error?.code).toBe(PERMISSION_DENIED);
      const deleted = await client.from("runs").delete().eq("id", anaRun);
      expect(deleted.error?.code).toBe(PERMISSION_DENIED);
    }
  });
});
