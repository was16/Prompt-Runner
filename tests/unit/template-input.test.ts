import { describe, expect, test } from "vitest";

import { detectBannerType } from "@/server/templates/image-type";
import { newTemplateSchema, promptSchema } from "@/server/templates/template-input";

import { JPEG, PNG, WEBP } from "../images";

const prompt = { systemPrompt: "Write slides.", provider: "mock", model: "mock-deck" };

describe("prompt fields", () => {
  test("normalizes line breaks, so an unchanged prompt stays equal", () => {
    const parsed = promptSchema.parse({ ...prompt, systemPrompt: "One\r\nTwo\r\n" });
    expect(parsed.systemPrompt).toBe("One\nTwo");
  });

  test("line breaks do not push a prompt over the limit", () => {
    const systemPrompt = "a\r\n".repeat(9_999) + "a";
    expect(promptSchema.safeParse({ ...prompt, systemPrompt }).success).toBe(true);
  });

  test.each([
    ["an empty prompt", { systemPrompt: "  \r\n " }],
    ["a prompt over the limit", { systemPrompt: "a".repeat(20_001) }],
    ["an unknown provider", { provider: "other" }],
    ["an empty model", { model: " " }],
    ["a model over the limit", { model: "m".repeat(101) }],
  ])("rejects %s", (_name, change) => {
    expect(promptSchema.safeParse({ ...prompt, ...change }).success).toBe(false);
  });

  test.each([
    ["", false],
    ["n".repeat(80), true],
    ["n".repeat(81), false],
  ])("name %j", (name, accepted) => {
    expect(newTemplateSchema.safeParse({ ...prompt, name }).success).toBe(accepted);
  });
});

describe("banner type", () => {
  test("recognizes PNG and JPEG by content", () => {
    expect(detectBannerType(PNG)).toEqual({ mime: "image/png", extension: "png" });
    expect(detectBannerType(JPEG)).toEqual({ mime: "image/jpeg", extension: "jpg" });
  });

  test.each([
    ["WebP", WEBP],
    ["SVG", new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ["a PNG cut after its signature", PNG.slice(0, 8)],
    ["an empty file", new Uint8Array()],
  ])("refuses %s", (_name, bytes) => {
    expect(detectBannerType(bytes)).toBeNull();
  });
});
