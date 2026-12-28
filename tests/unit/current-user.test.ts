import { AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";
import { beforeEach, expect, test, vi } from "vitest";

import { requireAdmin, requireUser } from "@/server/auth/current-user";

const { getUser, maybeSingle } = vi.hoisted(() => ({ getUser: vi.fn(), maybeSingle: vi.fn() }));

vi.mock("@/server/db/session-client", () => ({
  createSessionClient: async () => ({
    auth: { getUser },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
  notFound: () => {
    throw new Error("not found");
  },
}));

function signedInAs(role: string) {
  getUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  maybeSingle.mockResolvedValue({
    data: { user_id: "u1", email: "a@example.com", role },
    error: null,
  });
}

beforeEach(() => vi.resetAllMocks());

test("signed-out visitors go to the login page", async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() });
  await expect(requireUser()).rejects.toThrow("redirect /login");
  await expect(requireAdmin()).rejects.toThrow("redirect /login");
});

test("a session without a profile counts as signed out", async () => {
  signedInAs("user");
  maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(requireUser()).rejects.toThrow("redirect /login");
});

test("an auth outage is an error, not a sign-out", async () => {
  getUser.mockResolvedValue({
    data: { user: null },
    error: new AuthRetryableFetchError("down", 503),
  });
  await expect(requireUser()).rejects.toThrow("down");
});

test("a failed profile lookup denies access", async () => {
  signedInAs("admin");
  maybeSingle.mockResolvedValue({ data: null, error: { message: "boom" } });
  await expect(requireAdmin()).rejects.toThrow("boom");
});

test("only admins pass requireAdmin", async () => {
  signedInAs("user");
  await expect(requireUser()).resolves.toMatchObject({ id: "u1", role: "user" });
  await expect(requireAdmin()).rejects.toThrow("not found");

  signedInAs("admin");
  await expect(requireAdmin()).resolves.toMatchObject({ role: "admin" });
});
