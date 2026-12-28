import type { CookieOptionsWithName } from "@supabase/ssr";

/** The browser never talks to Supabase directly, so scripts do not need the session cookie. */
export const sessionCookieOptions: CookieOptionsWithName = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.NODE_ENV === "production",
};
