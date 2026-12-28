import "server-only";

import { addMonths, startOfMonth } from "@/lib/month";
import { requireAdmin } from "@/server/auth/current-user";
import { createAdminClient } from "@/server/db/admin-client";

export const USAGE_RUNS_PER_PAGE = 50;
const MONTHS_SHOWN = 12;

export type Usage = {
  runs: number;
  failedRuns: number;
  tokensIn: number;
  tokensOut: number;
  /** US dollars, without the runs whose cost is unknown. */
  cost: number;
  unknownCostRuns: number;
};

const NONE: Usage = { runs: 0, failedRuns: 0, tokensIn: 0, tokensOut: 0, cost: 0, unknownCostRuns: 0 };

type UsageRow = {
  runs: number;
  failed_runs: number;
  tokens_in: number;
  tokens_out: number;
  cost: number;
  unknown_cost_runs: number;
};

const toUsage = (row: UsageRow): Usage => ({
  runs: row.runs,
  failedRuns: row.failed_runs,
  tokensIn: row.tokens_in,
  tokensOut: row.tokens_out,
  cost: row.cost,
  unknownCostRuns: row.unknown_cost_runs,
});

const add = (a: Usage, b: Usage): Usage => ({
  runs: a.runs + b.runs,
  failedRuns: a.failedRuns + b.failedRuns,
  tokensIn: a.tokensIn + b.tokensIn,
  tokensOut: a.tokensOut + b.tokensOut,
  cost: a.cost + b.cost,
  unknownCostRuns: a.unknownCostRuns + b.unknownCostRuns,
});

/** Everything on the usage page. `month` must come from parseMonth. */
export async function getUsage(month: string, page: number) {
  await requireAdmin();
  const supabase = createAdminClient();
  const range = { p_from: startOfMonth(month), p_to: startOfMonth(addMonths(month, 1)) };
  const from = (page - 1) * USAGE_RUNS_PER_PAGE;

  const [templates, months, runs] = await Promise.all([
    supabase.rpc("usage_by_template", range),
    supabase.rpc("usage_by_month", {
      p_from: startOfMonth(addMonths(month, 1 - MONTHS_SHOWN)),
      p_to: range.p_to,
    }),
    supabase
      .from("runs")
      // No `input`: the list must not show what people typed.
      .select(
        "id, template_name, status, error, tokens_in, tokens_out, cost_estimate, created_at, owner:profiles(email), version:prompt_versions(provider, model)",
      )
      .gte("created_at", range.p_from)
      .lt("created_at", range.p_to)
      .order("created_at", { ascending: false })
      .order("id")
      // One extra row tells whether there is a next page.
      .range(from, from + USAGE_RUNS_PER_PAGE),
  ]);
  const error = templates.error ?? months.error ?? runs.error;
  if (error) throw new Error(`Could not load the usage: ${error.message}`);

  const byTemplate = templates.data!.map((row) => ({
    templateId: row.template_id,
    templateName: row.template_name,
    provider: row.provider,
    model: row.model,
    ...toUsage(row),
  }));
  return {
    total: byTemplate.reduce<Usage>(add, NONE),
    byTemplate,
    byMonth: Array.from({ length: MONTHS_SHOWN }, (_, index) => {
      const name = addMonths(month, -index);
      const row = months.data!.find((entry) => entry.month === name);
      return { month: name, ...(row ? toUsage(row) : NONE) };
    }),
    runs: runs.data!.slice(0, USAGE_RUNS_PER_PAGE).map((run) => ({
      id: run.id,
      templateName: run.template_name,
      email: run.owner.email,
      provider: run.version.provider,
      model: run.version.model,
      status: run.status,
      createdAt: run.created_at,
      ...describeCost(run),
    })),
    hasNext: runs.data!.length > USAGE_RUNS_PER_PAGE,
  };
}

/** Same rules as private.has_unknown_cost in the database. */
function describeCost(run: {
  status: string;
  error: string | null;
  tokens_in: number | null;
  tokens_out: number | null;
  cost_estimate: number | null;
}) {
  const tokens =
    run.tokens_in === null || run.tokens_out === null
      ? null
      : { in: run.tokens_in, out: run.tokens_out };
  const kind =
    run.cost_estimate !== null
      ? "known"
      : run.status === "queued" || run.status === "running"
        ? "in_progress"
        : run.error === "not_configured"
          ? "not_called"
          : tokens
            ? "unknown_price"
            : "not_reported";
  return { tokens, cost: run.cost_estimate, costKind: kind } as const;
}
