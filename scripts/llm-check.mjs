// Makes one real call to a provider and prints the validated deck. It may cost a few cents.
// Usage: npm run llm:check -- <provider> <model>
import { registerHooks } from "node:module";

// The app's modules use the "@/" alias and "server-only", which only its bundler understands.
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/")) return next(specifier, context);
    return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
  },
});

const [id, model] = process.argv.slice(2);
const { PROVIDER_IDS } = await import("@/config/providers");
if (!PROVIDER_IDS.includes(id) || !model) {
  console.error("Usage: npm run llm:check -- <provider> <model>");
  console.error(`Providers: ${PROVIDER_IDS.join(", ")}`);
  process.exit(1);
}

const { deckSchema, deckToText } = await import("@/server/deck/deck");
const { estimateCost } = await import("@/server/llm/cost");
const { generateStructured } = await import("@/server/llm/generate-structured");
const { getProvider } = await import("@/server/llm/registry");

const setting = (name) => process.env[name] || undefined;
const started = Date.now();
try {
  const provider = getProvider(id, {
    ANTHROPIC_API_KEY: setting("ANTHROPIC_API_KEY"),
    OPENAI_API_KEY: setting("OPENAI_API_KEY"),
    GEMINI_API_KEY: setting("GEMINI_API_KEY"),
    OLLAMA_BASE_URL: setting("OLLAMA_BASE_URL"),
  });
  const { data, usage } = await generateStructured(
    provider,
    {
      model,
      system: "You turn a short project update into a five-slide status deck.",
      user: "The fictional Lighthouse project finished its design phase. Testing starts next week. The main risk is a late supplier.",
      maxOutputTokens: 16_000,
      signal: AbortSignal.timeout(240_000),
    },
    { name: "deck", schema: deckSchema },
  );
  const cost = usage ? estimateCost(id, model, usage) : null;
  console.log(deckToText(data));
  console.log(`\nOK in ${((Date.now() - started) / 1000).toFixed(1)} s`, usage);
  console.log(cost === null ? "Price unknown: add the model to llm-pricing.ts" : `About $${cost.toFixed(6)}`);
} catch (error) {
  console.error(`Failed: ${error.code ?? "internal"}`, error.status ?? "");
  console.error(error.cause?.message ?? (error.code ? "" : error));
  process.exitCode = 1;
}
