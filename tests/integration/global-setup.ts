import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";
import type { TestProject } from "vitest/node";

import type { Database } from "@/server/db/database.types";

import { startFakeOllama } from "./fake-ollama";
import { startFakeResend } from "./fake-resend";
import { saveTestIntegrations } from "./test-integrations";

const PORT = 3199;

declare module "vitest" {
  export interface ProvidedContext {
    appUrl: string;
    ollamaUrl: string;
    resendUrl: string;
  }
}

/**
 * The tests share this database with development. They only touch integrations whose hint ends
 * with "test", as theirs do, so they can neither lose a real key nor spend money with it.
 */
async function prepareIntegrations() {
  const service = createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const { data: existing } = await service.from("integrations").select("id, hint").throwOnError();
  const real = existing.filter(({ hint }) => !hint.endsWith("test"));
  if (real.length > 0) {
    throw new Error(
      `This database holds saved keys (${real.map(({ id }) => id).join(", ")}). Remove them on the Integrations page before running the integration tests.`,
    );
  }
  const removeAll = async () => {
    const { data } = await service.from("integrations").select("id, hint").throwOnError();
    for (const { id, hint } of data) {
      if (hint.endsWith("test")) await service.rpc("remove_integration", { p_id: id }).throwOnError();
    }
  };
  // Left behind by a test run that was cut off.
  await removeAll();
  return {
    removeAll,
    async save(ollamaUrl: string) {
      await saveTestIntegrations(service, ollamaUrl);
    },
  };
}

/** Serves the production build for the page tests. `npm run test:integration` builds it first. */
export default async function setup(project: TestProject) {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { hostname } = new URL(process.env.SUPABASE_URL ?? "http://missing");
  if (!["127.0.0.1", "localhost"].includes(hostname)) {
    throw new Error("Integration tests create and delete users: they only run on local Supabase.");
  }

  const settings = await prepareIntegrations();

  const appUrl = `http://localhost:${PORT}`;
  const ollama = await startFakeOllama();
  const resend = await startFakeResend();
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", `${PORT}`], {
    stdio: ["ignore", "ignore", "inherit"],
    // The Resend SDK reads this address, so tests can never send an email.
    env: { ...process.env, RESEND_BASE_URL: resend.url },
  });
  let exited = false;
  server.once("exit", () => (exited = true));

  const deadline = Date.now() + 30_000;
  while (!(await fetch(`${appUrl}/login`).then((r) => r.ok, () => false))) {
    if (exited || Date.now() > deadline) {
      server.kill();
      ollama.close();
      resend.close();
      throw new Error("The app did not start. Is the build up to date and local Supabase running?");
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  // Something else on this port would answer while our own server exits.
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (exited) {
    ollama.close();
    resend.close();
    throw new Error(`Port ${PORT} is already in use.`);
  }

  await settings.save(ollama.url);

  project.provide("appUrl", appUrl);
  project.provide("ollamaUrl", ollama.url);
  project.provide("resendUrl", resend.url);
  return async () => {
    await settings.removeAll();
    server.kill();
    ollama.close();
    resend.close();
  };
}
