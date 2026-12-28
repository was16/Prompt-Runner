import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FormMessage } from "@/components/form-message";
import { RunStatus } from "@/components/run-status";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format-date";
import { getRun } from "@/server/runs/runs-service";

import { AutoRefresh } from "./auto-refresh";

export const metadata: Metadata = { title: "Run" };

export default async function RunPage({ params }: PageProps<"/runs/[id]">) {
  const run = await getRun((await params).id);
  if (!run) notFound();
  return (
    <>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold wrap-anywhere">{run.templateName}</h1>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span role="status">
            <RunStatus status={run.status} />
          </span>
          {formatDate(run.createdAt)}
        </p>
      </div>

      {run.active && (
        <>
          <AutoRefresh />
          <p className="text-sm">
            Working on it. This usually takes less than a minute, and you can leave this page.
          </p>
          <noscript>
            <a href={`/runs/${run.id}`} className="text-sm underline underline-offset-4">
              Check again
            </a>
          </noscript>
        </>
      )}
      {run.errorMessage && <FormMessage result={{ ok: false, message: run.errorMessage }} />}
      {!run.active && run.pptxPath && (
        // A plain link: the router would prefetch it and follow the redirect to the file.
        <Button asChild>
          <a href={`/runs/${run.id}/deck`}>Download PowerPoint</a>
        </Button>
      )}
      {!run.active && run.delivery?.status === "sent" && (
        <p className="text-sm text-muted-foreground wrap-anywhere">Sent to {run.delivery.email}.</p>
      )}
      {!run.active && run.delivery?.status === "logged" && (
        <p className="text-sm text-muted-foreground">
          Email is turned off on this server, so nothing was sent.
        </p>
      )}
      {!run.active && run.outputText && (
        <section aria-labelledby="result-heading" className="space-y-2">
          <h2 id="result-heading" className="font-medium">
            Result
          </h2>
          <div className="rounded-lg border p-4 text-sm wrap-anywhere whitespace-pre-wrap">
            {run.outputText}
          </div>
        </section>
      )}
      <section aria-labelledby="input-heading" className="space-y-2">
        <h2 id="input-heading" className="font-medium">
          Your instructions
        </h2>
        <div className="rounded-lg bg-muted p-4 text-sm wrap-anywhere whitespace-pre-wrap">
          {run.input}
        </div>
      </section>
    </>
  );
}
