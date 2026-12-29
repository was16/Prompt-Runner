import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { APP_FONTS, parseAppFont, parseMenuCollapsed, parseTheme, THEMES } from "@/config/appearance";
import { DECK_COLORS } from "@/config/deck-style";
import { NEUTRALS } from "@/server/deck/design";

const css = readFileSync("src/app/globals.css", "utf8");

/** WCAG contrast ratio of two hex colors. */
function contrast(first: string, second: string) {
  const luminance = (color: string) => {
    const [r, g, b] = [0, 2, 4].map((at) => {
      const value = parseInt(color.replace("#", "").slice(at, at + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** The value of a color in one theme. */
function themeColor(name: string, theme: "light" | "dark") {
  const value = new RegExp(`--${name}: ([^;]+);`).exec(css)![1];
  const colors = value.match(/#[0-9a-f]{6}/g)!;
  return theme === "dark" ? colors.at(-1)! : colors[0];
}

describe.each(["light", "dark"] as const)("%s theme", (theme) => {
  test.each([
    ["foreground", "background"],
    ["foreground", "sidebar-hover"],
    ["muted-foreground", "background"],
    ["muted-foreground", "card"],
    ["muted-foreground", "muted"],
    ["muted-foreground", "sidebar"],
    ["primary-foreground", "primary"],
    ["primary-foreground", "primary-hover"],
    ["accent-foreground", "accent"],
    ["accent-foreground", "background"],
    ["destructive", "destructive-muted"],
  ])("%s is readable on %s", (text, background) => {
    expect(contrast(themeColor(text, theme), themeColor(background, theme))).toBeGreaterThanOrEqual(4.5);
  });

  test.each(["background", "sidebar", "card"])("the focus ring is visible on %s", (background) => {
    expect(contrast(themeColor("ring", theme), themeColor(background, theme))).toBeGreaterThanOrEqual(3);
  });
});

test.each(DECK_COLORS)("$label slides are readable", ({ accent }) => {
  for (const background of [NEUTRALS.background, NEUTRALS.surface]) {
    for (const text of [accent, NEUTRALS.ink, NEUTRALS.text, NEUTRALS.muted]) {
      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("unknown cookies become the defaults", () => {
  for (const value of [undefined, "", "<script>"]) {
    expect(parseTheme(value)).toBe("system");
    expect(parseAppFont(value)).toBe("outfit-inter");
    expect(parseMenuCollapsed(value)).toBe(false);
  }
  for (const { id } of THEMES) expect(parseTheme(id)).toBe(id);
  for (const { id } of APP_FONTS) expect(parseAppFont(id)).toBe(id);
  expect(parseMenuCollapsed("collapsed")).toBe(true);
});

test("every font on offer other than the default is defined in the styles", () => {
  for (const { id } of APP_FONTS.slice(1)) expect(css).toContain(`[data-font="${id}"]`);
});
