// Prints the token cost table of the README from the price table. Usage: npm run costs
import { pathToFileURL } from "node:url";

import { MODEL_PRICES } from "../src/config/llm-pricing.ts";

export const RUNS = 100;
/** Assumed, not measured. Keep in step with the sentence above the table in the README. */
export const TOKENS_PER_RUN = { input: 1_000, output: 1_500 };

export function costTable() {
  const rows = MODEL_PRICES.map(({ provider, model, input, output }) => {
    const perRun = (TOKENS_PER_RUN.input * input + TOKENS_PER_RUN.output * output) / 1_000_000;
    return `| ${provider} | \`${model}\` | $${(perRun * RUNS).toFixed(2)} |`;
  });
  return [
    `| Provider | Model | ${RUNS} runs |`,
    "| --- | --- | --- |",
    ...rows,
    "| ollama, mock | Any | $0.00 |",
  ].join("\n");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) console.log(costTable());
