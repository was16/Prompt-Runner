import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

import type { TestProject } from "vitest/node";

import { startFakeOllama } from "./fake-ollama";
import { startFakeResend } from "./fake-resend";

const PORT = 3199;

declare module "vitest" {
  export interface ProvidedContext {
    appUrl: string;
    ollamaUrl: string;
    resendUrl: string;
  }
}

/** Serves the production build for the page tests. `npm run test:integration` builds it first. */
export default async function setup(project: TestProject) {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { hostname } = new URL(process.env.SUPABASE_URL ?? "http://missing");
  if (!["127.0.0.1", "localhost"].includes(hostname)) {
    throw new Error("Integration tests create and delete users: they only run on local Supabase.");
  }

  const appUrl = `http://localhost:${PORT}`;
  const ollama = await startFakeOllama();
  const resend = await startFakeResend();
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", `${PORT}`], {
    stdio: ["ignore", "ignore", "inherit"],
    // These values win over .env.local, so tests can never spend money or send emails.
    env: {
      ...process.env,
      ANTHROPIC_API_KEY: "",
      OPENAI_API_KEY: "",
      GEMINI_API_KEY: "",
      OLLAMA_BASE_URL: ollama.url,
      RESEND_API_KEY: "re_fake",
      RESEND_BASE_URL: resend.url,
      EMAIL_FROM: "Prompt Runner <runs@example.com>",
    },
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

  project.provide("appUrl", appUrl);
  project.provide("ollamaUrl", ollama.url);
  project.provide("resendUrl", resend.url);
  return () => {
    server.kill();
    ollama.close();
    resend.close();
  };
}
