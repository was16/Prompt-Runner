import { beforeEach, expect, test, vi } from "vitest";

import { inviteErrorMessage } from "@/server/users/invite-error";
import { inviteUser } from "@/server/users/users-service";

const { requireAdmin, inviteUserByEmail } = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  inviteUserByEmail: vi.fn(),
}));

vi.mock("@/server/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/server/db/session-client", () => ({ createSessionClient: vi.fn() }));
vi.mock("@/server/db/admin-client", () => ({
  createAdminClient: () => ({ auth: { admin: { inviteUserByEmail } } }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test("a rejected caller never reaches the admin client", async () => {
  requireAdmin.mockRejectedValue(new Error("not found"));
  await expect(inviteUser("new@example.com")).rejects.toThrow("not found");
  expect(inviteUserByEmail).not.toHaveBeenCalled();
});

test("an invalid email is not sent", async () => {
  await expect(inviteUser("nope")).resolves.toMatchObject({ ok: false });
  expect(inviteUserByEmail).not.toHaveBeenCalled();
});

test("invites the normalized address", async () => {
  inviteUserByEmail.mockResolvedValue({ error: null });
  await expect(inviteUser(" New@Example.com ")).resolves.toEqual({
    ok: true,
    message: "Invitation sent to new@example.com.",
  });
  expect(inviteUserByEmail).toHaveBeenCalledWith("new@example.com");
});

test.each([
  [{ code: "email_exists", status: 422 }, /already has access/],
  [{ code: "over_email_send_rate_limit", status: 429 }, /Too many emails/],
  [{ code: "email_address_invalid", status: 400 }, /rejected/],
  [{ status: 500 }, /could not be sent/],
])("explains %j", (error, message) => {
  expect(inviteErrorMessage(error)).toMatch(message);
});
