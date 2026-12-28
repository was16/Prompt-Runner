import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const vendorSdks = {
  group: ["@anthropic-ai/*", "/openai", "/openai/*", "@google/genai", "@google/genai/*"],
  message: "Vendor SDKs are only allowed in src/server/llm/providers/. Use the LlmProvider interface.",
};
const adminClient = {
  group: ["**/db/admin-client"],
  message: "The admin client bypasses row level security. Use it only in src/server/.",
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: { "no-restricted-imports": ["error", { patterns: [vendorSdks, adminClient] }] },
  },
  {
    files: ["src/server/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [vendorSdks] }] },
  },
  {
    files: ["src/server/llm/providers/**"],
    rules: { "no-restricted-imports": "off" },
  },
  globalIgnores([".next/**", "next-env.d.ts", "src/server/db/database.types.ts"]),
]);
