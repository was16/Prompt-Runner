import type { Metadata } from "next";
import Link from "next/link";

import { RunStatus } from "@/components/run-status";
import { formatDate } from "@/lib/format-date";
import { parsePage } from "@/lib/parse-page";
import { listOwnRuns } from "@/server/runs/runs-service";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage({ searchParams }: PageProps<"/runs">) {
  const page = parsePage((await searchParams).page);
  const { runs, hasNext } = await listOwnRuns(page);
  return (
    <>
      <h1 className="text-3xl wrap-anywhere">History</h1>
      {runs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {page === 1 ? "You have not run any templates yet." : "There are no more runs."}
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card text-sm">
          {runs.map((run) => (
            <li key={run.id}>
              <Link href={`/runs/${run.id}`} className="flex items-center gap-4 p-3.5 -outline-offset-2 hover:bg-muted">
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block font-medium wrap-anywhere">{run.title ?? run.templateName}</span>
                  <span className="block text-muted-foreground">
                    {run.title ? `${run.templateName}, ` : ""}
                    {formatDate(run.createdAt)}
                  </span>
                  <span className="block truncate text-muted-foreground">{run.input}</span>
                </span>
                <RunStatus status={run.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(page > 1 || hasNext) && (
        <nav aria-label="Pages" className="flex gap-4 text-sm">
          {page > 1 && (
            <Link href={`/runs?page=${page - 1}`} className="underline underline-offset-4">
              Newer
            </Link>
          )}
          {hasNext && (
            <Link href={`/runs?page=${page + 1}`} className="underline underline-offset-4">
              Older
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
