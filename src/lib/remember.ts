import type { COOKIES } from "@/config/appearance";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** Keeps a display choice in this browser. */
export function remember(name: (typeof COOKIES)[keyof typeof COOKIES], value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}
