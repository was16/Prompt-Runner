/** Kept in cookies, so the server renders the right look at once. They are not sensitive. */
export const THEMES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "Same as device" },
] as const;

/** Defined in globals.css. */
export const APP_FONTS = [
  { id: "outfit-inter", label: "Outfit and Inter" },
  { id: "figtree", label: "Figtree" },
  { id: "lora-inter", label: "Lora and Inter" },
  { id: "device", label: "Device font" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export type AppFontId = (typeof APP_FONTS)[number]["id"];

export const COOKIES = { theme: "theme", font: "font", menu: "menu" } as const;

/** Anything unknown becomes the default. */
export const parseTheme = (value: string | undefined): ThemeId =>
  THEMES.find(({ id }) => id === value)?.id ?? "system";
export const parseAppFont = (value: string | undefined): AppFontId =>
  APP_FONTS.find(({ id }) => id === value)?.id ?? "outfit-inter";
export const parseMenuCollapsed = (value: string | undefined): boolean => value === "collapsed";
