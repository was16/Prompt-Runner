// Writes .env.local from the running local Supabase stack. Never overwrites an existing file.
import { execSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const FILE = ".env.local";
const VARIABLES = {
  SUPABASE_URL: "API_URL",
  SUPABASE_PUBLISHABLE_KEY: "PUBLISHABLE_KEY",
  SUPABASE_SECRET_KEY: "SECRET_KEY",
};

if (existsSync(FILE) || Object.keys(VARIABLES).every((name) => process.env[name])) process.exit(0);

function fail() {
  console.error("Local Supabase is not running. Start it with `npx supabase start` and try again.");
  process.exit(1);
}

let status = "";
try {
  status = execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
} catch {
  fail();
}

const lines = Object.entries(VARIABLES).map(([name, source]) => {
  const value = status.match(new RegExp(`^${source}="?([^"\\r\\n]+)"?`, "m"))?.[1];
  if (!value) fail();
  return `${name}=${value}`;
});

writeFileSync(FILE, `# Generated from the local Supabase stack. Safe to delete.\n${lines.join("\n")}\n`);
console.log(`Created ${FILE} from the local Supabase stack.`);
