import { expect, test } from "vitest";

import { parseEnv } from "@/config/env";

const valid = {
  SUPABASE_URL: "http://127.0.0.1:54421",
  SUPABASE_PUBLISHABLE_KEY: "publishable",
  SUPABASE_SECRET_KEY: "secret",
};

test("returns only the known variables", () => {
  expect(parseEnv({ ...valid, OTHER: "x" })).toEqual(valid);
});

test("names what is wrong without printing values", () => {
  const parse = () => parseEnv({ ...valid, SUPABASE_URL: "not-a-url", SUPABASE_SECRET_KEY: "" });
  expect(parse).toThrow(/SUPABASE_URL, SUPABASE_SECRET_KEY/);
  expect(parse).not.toThrow(/not-a-url/);
});
