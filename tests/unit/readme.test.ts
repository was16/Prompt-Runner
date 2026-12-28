import { readFileSync } from "node:fs";

import { expect, test } from "vitest";

import { MODEL_PRICES, PRICES_CHECKED_ON } from "@/config/llm-pricing";
import { estimateCost } from "@/server/llm/cost";

import { costTable, RUNS, TOKENS_PER_RUN } from "../../scripts/costs.mjs";

const readme = readFileSync("README.md", "utf8").replaceAll("\r\n", "\n");

test("the README shows the current token costs", () => {
  // To fix a failure, paste the output of `npm run costs` into the README.
  expect(readme).toContain(costTable());
  expect(readme).toContain(`checked on ${PRICES_CHECKED_ON}`);
  expect(readme).toContain(
    `${TOKENS_PER_RUN.input.toLocaleString("en-US")} input and ${TOKENS_PER_RUN.output.toLocaleString("en-US")} output tokens`,
  );
});

test("the table agrees with the cost saved for each run", () => {
  const usage = { inputTokens: TOKENS_PER_RUN.input, outputTokens: TOKENS_PER_RUN.output };
  for (const { provider, model } of MODEL_PRICES) {
    const cost = estimateCost(provider, model, usage)! * RUNS;
    expect(costTable()).toContain(`\`${model}\` | $${cost.toFixed(2)} |`);
  }
});
