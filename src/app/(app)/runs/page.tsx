import type { Metadata } from "next";
import Link from "next/link";

import { RunStatus } from "@/components/run-status";
import { formatDate } from "@/lib/format-date";
import { listOwnRuns } from "@/server/runs/runs-service";

export const metadata: Metadata = { title: "History" };

const parsePage = (value: string | string[] | undefined) => {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
};

export default async function HistoryPage({ searchParams }: PageProps<"/runs">) {
  const page = parsePage((await searchParams).page);
  const { runs, hasNext } = await listOwnRuns(page);
  return (
    <>
      <h1 className="text-xl font-semibold">History</h1>
      {runs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {page === 1 ? "You have not run any templates yet." : "There are no more runs."}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border text-sm">
          {runs.map((run) => (
            <li key={run.id}>
              <Link href={`/runs/${run.id}`} className="block space-y-1 p-3 hover:bg-muted">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium wrap-anywhere">{run.templateName}</span>
                  <RunStatus status={run.status} />
                  <span className="text-muted-foreground">{formatDate(run.createdAt)}</span>
                </span>
                <span className="block truncate text-muted-foreground">{run.input}</span>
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
