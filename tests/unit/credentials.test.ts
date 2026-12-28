import { describe, expect, test } from "vitest";

import { confirmLinkSchema, emailSchema, newPasswordSchema } from "@/server/auth/credentials";

describe("email", () => {
  test("is trimmed and lowercased", () => {
    expect(emailSchema.parse("  Ana@Example.COM ")).toBe("ana@example.com");
  });

  test.each(["", "ana", "ana@", null, `${"a".repeat(250)}@example.com`])("rejects %j", (value) => {
    expect(emailSchema.safeParse(value).success).toBe(false);
  });
});

describe("new password", () => {
  test.each([
    ["nine chars", "a".repeat(9), false],
    ["ten chars", "a".repeat(10), true],
    ["72 bytes", "a".repeat(72), true],
    ["73 bytes", "a".repeat(73), false],
    ["over 72 bytes in fewer characters", "é".repeat(40), false],
  ])("%s", (_name, value, accepted) => {
    expect(newPasswordSchema.safeParse(value).success).toBe(accepted);
  });
});

describe("confirm link", () => {
  test.each([
    ["invite", true],
    ["recovery", true],
    ["signup", false],
    ["magiclink", false],
  ])("type %s", (type, accepted) => {
    expect(confirmLinkSchema.safeParse({ type, token_hash: "abc" }).success).toBe(accepted);
  });

  test("requires a single token", () => {
    expect(confirmLinkSchema.safeParse({ type: "invite" }).success).toBe(false);
    expect(confirmLinkSchema.safeParse({ type: "invite", token_hash: ["a", "b"] }).success).toBe(false);
  });
});
