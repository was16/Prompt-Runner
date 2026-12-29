import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { linksSentTo, waitForLinks } from "./mailbox";
import {
  createUser,
  deleteUsers,
  findProfile,
  PASSWORD,
  SEED_PASSWORD,
  service,
  uniqueEmail,
} from "./supabase";
import { Visitor } from "./visitor";

let admin: Visitor;
let member: Visitor;
let memberEmail: string;
const createdEmails: string[] = [];

const newEmail = (label: string) => {
  const email = uniqueEmail(label);
  createdEmails.push(email);
  return email;
};

/** The emailed link points to the configured site URL; keep only the part the test server needs. */
const pathOf = (link: string) => {
  const url = new URL(link);
  return url.pathname + url.search;
};

async function invite(email: string) {
  const users = await admin.open("/admin/users");
  return admin.submit(admin.form(users, "Send invitation"), { email });
}

beforeAll(async () => {
  memberEmail = (await createUser("member")).email;
  createdEmails.push(memberEmail);
  admin = new Visitor();
  member = new Visitor();
  await admin.signIn("admin@example.com", SEED_PASSWORD);
  await member.signIn(memberEmail, PASSWORD);
});

afterAll(() => deleteUsers(...createdEmails));

describe("page access", () => {
  test.each(["/", "/admin/users", "/set-password", "/no-such-page"])(
    "signed-out visitors to %s land on the login page",
    async (path) => {
      const page = await new Visitor().open(path);
      expect(page).toMatchObject({ status: 200, path: "/login" });
    },
  );

  test("an admin can open the users page", async () => {
    const page = await admin.open("/admin/users");
    expect(page.status).toBe(200);
    expect(page.html).toContain("Invite someone");
  });

  test("a non-admin gets a 404 on the users page", async () => {
    expect((await member.open("/")).status).toBe(200);
    const page = await member.open("/admin/users");
    expect(page.status).toBe(404);
    expect(page.html).not.toContain("admin@example.com");
  });

  test("only admins see the admin links, and everyone can open Appearance", async () => {
    const links = ["/admin/templates", "/admin/integrations", "/settings/appearance"];
    const forAdmin = await admin.open("/settings/appearance");
    const forMember = await member.open("/settings/appearance");
    expect([forAdmin.status, forMember.status]).toEqual([200, 200]);
    expect(links.filter((link) => forAdmin.html.includes(`href="${link}"`))).toEqual(links);
    expect(links.filter((link) => forMember.html.includes(`href="${link}"`))).toEqual(["/settings/appearance"]);
  });

  test("a non-admin cannot call the invite action", async () => {
    const email = newEmail("smuggled");
    const form = admin.form(await admin.open("/admin/users"), "Send invitation");
    const page = await member.submit(form, { email });
    expect(page.status).toBe(404);
    expect(await findProfile(email)).toBeNull();
    // The same form works for an admin, so the rejection above comes from the role.
    await admin.submit(form, { email });
    expect(await findProfile(email)).not.toBeNull();
  });

  test("deleting a user ends their session", async () => {
    const { id, email } = await createUser("removed");
    const visitor = new Visitor();
    expect((await visitor.signIn(email, PASSWORD)).path).toBe("/");
    await service.auth.admin.deleteUser(id);
    expect((await visitor.open("/")).path).toBe("/login");
  });
});

describe("invitation", () => {
  test("invite, accept, choose a password, sign out and sign in again", async () => {
    const email = newEmail("guest");
    const sent = await invite(email);
    expect(sent.html).toContain(`Invitation sent to ${email}.`);
    expect(await findProfile(email)).toMatchObject({ role: "user", confirmed_at: null });

    const [link] = await waitForLinks(email, 1);
    const guest = new Visitor();

    // An email scanner opening the link must not use it up.
    await new Visitor().open(pathOf(link));
    const welcome = await guest.open(pathOf(link));
    expect((await findProfile(email))?.confirmed_at).toBeNull();

    const choose = await guest.submit(guest.form(welcome, "Accept invitation"));
    expect(choose.path).toBe("/set-password");
    expect((await findProfile(email))?.confirmed_at).not.toBeNull();

    const form = guest.form(choose, "Save password");
    const mismatch = await guest.submit(form, { password: PASSWORD, confirmation: "something else" });
    expect(mismatch.html).toContain("The passwords do not match.");
    const home = await guest.submit(form, { password: PASSWORD, confirmation: PASSWORD });
    expect(home).toMatchObject({ status: 200, path: "/" });

    expect((await guest.submit(guest.form(home, "Sign out"))).path).toBe("/login");
    expect((await guest.open("/")).path).toBe("/login");
    expect((await guest.signIn(email, PASSWORD)).path).toBe("/");

    const reused = new Visitor();
    const again = await reused.submit(reused.form(await reused.open(pathOf(link)), "Accept invitation"));
    expect(again.html).toContain("This invitation has expired or was already used.");
  });

  test("a pending invitation can be resent; an active user is reported", async () => {
    const email = newEmail("pending");
    await invite(email);
    await waitForLinks(email, 1);
    // Supabase accepts one email per address per second (max_frequency in config.jsonc).
    await new Promise((resolve) => setTimeout(resolve, 1100));
    expect((await invite(email)).html).toContain(`Invitation sent to ${email}.`);

    const [newest] = await waitForLinks(email, 2);
    const guest = new Visitor();
    const accepted = await guest.submit(guest.form(await guest.open(pathOf(newest)), "Accept invitation"));
    expect(accepted.path).toBe("/set-password");

    expect((await invite(email)).html).toContain("This person already has access.");
  });
});

describe("password", () => {
  test("login does not reveal which emails have an account", async () => {
    const message = "Wrong email or password.";
    expect((await new Visitor().signIn(memberEmail, "wrong password")).html).toContain(message);
    expect((await new Visitor().signIn(uniqueEmail("nobody"), PASSWORD)).html).toContain(message);
  });

  test("a forgotten password can be reset", async () => {
    const { email } = await createUser("forgetful");
    createdEmails.push(email);
    const unknown = uniqueEmail("nobody");
    const visitor = new Visitor();
    const form = visitor.form(await visitor.open("/forgot-password"), "Send reset link");

    const message = "If this email has an account, a reset link is on its way.";
    expect((await visitor.submit(form, { email })).html).toContain(message);
    expect((await visitor.submit(form, { email: unknown })).html).toContain(message);

    const [link] = await waitForLinks(email, 1);
    expect(await linksSentTo(unknown)).toEqual([]);

    // A different visitor: the link must work on another device.
    const other = new Visitor();
    const choose = await other.submit(other.form(await other.open(pathOf(link)), "Continue"));
    expect(choose.path).toBe("/set-password");
    const password = "a-brand-new-password";
    await other.submit(other.form(choose, "Save password"), { password, confirmation: password });

    expect((await new Visitor().signIn(email, PASSWORD)).path).toBe("/login");
    expect((await new Visitor().signIn(email, password)).path).toBe("/");
  });

  test("the confirm page rejects other link types", async () => {
    const page = await new Visitor().open("/auth/confirm?type=signup&token_hash=abc");
    expect(page.html).toContain("Invalid link");
  });
});
