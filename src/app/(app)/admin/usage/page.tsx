import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { RunStatus } from "@/components/run-status";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/format-date";
import { formatCost, formatCount } from "@/lib/format-usage";
import { addMonths, currentMonth, formatMonth, parseMonth } from "@/lib/month";
import { parsePage } from "@/lib/parse-page";
import { getUsage, type Usage } from "@/server/usage/usage-service";

export const metadata: Metadata = { title: "Usage" };

type Run = Awaited<ReturnType<typeof getUsage>>["runs"][number];

const link = "underline underline-offset-4";
const number = "text-right tabular-nums";
const monthPath = (month: string) => `/admin/usage?month=${month}`;

/** Never shows a plain total when part of it is unknown. */
function costOf({ cost, runs, unknownCostRuns }: Usage): string {
  if (unknownCostRuns === 0) return formatCost(cost);
  if (unknownCostRuns === runs) return "Unknown";
  return `${formatCost(cost)} + ${formatCount(unknownCostRuns)} unknown`;
}

function runCost(run: Run): string {
  switch (run.costKind) {
    case "known":
      return formatCost(run.cost ?? 0);
    case "in_progress":
      return "In progress";
    case "not_called":
      return formatCost(0);
    case "unknown_price":
      return "Unknown";
    case "not_reported":
      return "Not reported";
  }
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-lg">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function UsagePage({ searchParams }: PageProps<"/admin/usage">) {
  const query = await searchParams;
  const month = parseMonth(query.month);
  const page = parsePage(query.page);
  const { total, byTemplate, byMonth, runs, hasNext } = await getUsage(month, page);

  const totals = [
    ["Runs", formatCount(total.runs)],
    ["Failed", formatCount(total.failedRuns)],
    ["Tokens in", formatCount(total.tokensIn)],
    ["Tokens out", formatCount(total.tokensOut)],
    ["Estimated cost", total.runs > 0 && total.unknownCostRuns === total.runs ? "Unknown" : formatCost(total.cost)],
  ];

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-3xl wrap-anywhere">Usage in {formatMonth(month)}</h1>
        <nav aria-label="Months" className="flex gap-4 text-sm">
          <Link href={monthPath(addMonths(month, -1))} className={link}>
            Previous month
          </Link>
          {month < currentMonth() && (
            <Link href={monthPath(addMonths(month, 1))} className={link}>
              Next month
            </Link>
          )}
        </nav>
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-5">
        {totals.map(([label, value]) => (
          <div key={label} className="bg-background p-3 last:col-span-2 sm:last:col-span-1">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-heading text-2xl font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-1 text-sm text-muted-foreground">
        {total.unknownCostRuns > 0 && (
          <p className="text-foreground">
            {total.unknownCostRuns === 1
              ? "1 run has an unknown cost and is not in the total."
              : `${formatCount(total.unknownCostRuns)} runs have an unknown cost and are not in the total.`}
          </p>
        )}
        <p>
          Costs are estimates in US dollars, at the prices known when each run finished. The
          provider&apos;s invoice is what counts. Months are in UTC.
        </p>
      </div>

      {total.runs === 0 ? (
        <p className="text-sm">There were no runs in this month.</p>
      ) : (
        <>
          <Section id="templates-heading" title="By template and model">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Template</TableHead>
                  <TableHead>Provider and model</TableHead>
                  <TableHead className="text-right">Runs</TableHead>
                  <TableHead className="text-right">Tokens in / out</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byTemplate.map((row) => (
                  <TableRow key={`${row.templateId}/${row.provider}/${row.model}`}>
                    <TableCell>
                      <Link href={`/admin/templates/${row.templateId}`} className={link}>
                        {row.templateName}
                      </Link>
                    </TableCell>
                    <TableCell>{`${row.provider} / ${row.model}`}</TableCell>
                    <TableCell className={number}>{formatCount(row.runs)}</TableCell>
                    <TableCell className={number}>
                      {`${formatCount(row.tokensIn)} / ${formatCount(row.tokensOut)}`}
                    </TableCell>
                    <TableCell className={number}>{costOf(row)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Section>

          <Section id="runs-heading" title="Runs">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Person</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Tokens in / out</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell>
                      <Link href={`/runs/${run.id}`} className={link}>
                        {formatDate(run.createdAt)}
                      </Link>
                    </TableCell>
                    <TableCell>{run.email}</TableCell>
                    <TableCell>{run.templateName}</TableCell>
                    <TableCell>{run.model}</TableCell>
                    <TableCell>
                      <RunStatus status={run.status} />
                    </TableCell>
                    <TableCell className={number}>
                      {run.tokens ? `${formatCount(run.tokens.in)} / ${formatCount(run.tokens.out)}` : "–"}
                    </TableCell>
                    <TableCell className={number}>{runCost(run)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {(page > 1 || hasNext) && (
              <nav aria-label="Pages" className="flex gap-4 text-sm">
                {page > 1 && (
                  <Link href={`${monthPath(month)}&page=${page - 1}`} className={link}>
                    Newer
                  </Link>
                )}
                {hasNext && (
                  <Link href={`${monthPath(month)}&page=${page + 1}`} className={link}>
                    Older
                  </Link>
                )}
              </nav>
            )}
          </Section>
        </>
      )}

      <Section id="months-heading" title="By month">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Runs</TableHead>
              <TableHead className="text-right">Tokens in / out</TableHead>
              <TableHead className="text-right">Cost</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {byMonth.map((row) => (
              <TableRow key={row.month}>
                <TableCell>
                  <Link href={monthPath(row.month)} className={link}>
                    {formatMonth(row.month)}
                  </Link>
                </TableCell>
                <TableCell className={number}>{formatCount(row.runs)}</TableCell>
                <TableCell className={number}>
                  {`${formatCount(row.tokensIn)} / ${formatCount(row.tokensOut)}`}
                </TableCell>
                <TableCell className={number}>{costOf(row)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
    </>
  );
}
