import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DeckGallery } from "@/components/deck/deck-gallery";
import { ContentSlide, CoverSlide } from "@/components/deck/slide";
import { FormMessage } from "@/components/form-message";
import { Icon } from "@/components/icon";
import { RunStatus } from "@/components/run-status";
import { Button } from "@/components/ui/button";
import { formatDate, formatDay } from "@/lib/format-date";
import { getRun, getRunBannerPath } from "@/server/runs/runs-service";
import { getBannerUrl } from "@/server/templates/banner-service";

import { AutoRefresh } from "./auto-refresh";

export const metadata: Metadata = { title: "Run" };

export default async function RunPage({ params }: PageProps<"/runs/[id]">) {
  const run = await getRun((await params).id);
  if (!run) notFound();
  const preview = run.active ? null : run.preview;
  const bannerUrl = preview && (await getBannerUrl(await getRunBannerPath(run.versionId)));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <h1 className="text-3xl wrap-anywhere">{run.title ?? run.templateName}</h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span role="status">
              <RunStatus status={run.status} />
            </span>
            {run.title && <span>{run.templateName},</span>}
            {formatDate(run.createdAt)}
          </p>
        </div>
        {!run.active && run.pptxPath && (
          // A plain link: the router would prefetch it and follow the redirect to the file.
          <Button asChild>
            <a href={`/runs/${run.id}/deck`}>
              <Icon name="download" />
              Download PowerPoint
            </a>
          </Button>
        )}
      </div>

      {run.active && (
        <>
          <AutoRefresh />
          <div aria-hidden="true" className="h-1 w-44 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
          </div>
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
      {!run.active && run.delivery?.status === "sent" && (
        <p className="text-sm text-muted-foreground wrap-anywhere">Sent to {run.delivery.email}.</p>
      )}
      {!run.active && run.delivery?.status === "logged" && (
        <p className="text-sm text-muted-foreground">
          Email is turned off on this server, so nothing was sent.
        </p>
      )}
      {preview && (
        <DeckGallery
          slides={[
            {
              title: preview.title,
              notes: "",
              picture: (
                <CoverSlide
                  preview={preview}
                  templateName={run.templateName}
                  date={formatDay(run.createdAt)}
                  bannerUrl={bannerUrl}
                />
              ),
            },
            ...preview.slides.map(({ title, notes }, index) => ({
              title,
              notes,
              picture: <ContentSlide preview={preview} index={index} />,
            })),
          ]}
        />
      )}
      {!run.active && run.outputText && (
        <details open={!preview} className="rounded-xl border bg-card p-4">
          <summary className="cursor-pointer font-heading font-medium">Result as text</summary>
          <div className="pt-3 text-sm wrap-anywhere whitespace-pre-wrap">
            {run.outputText}
          </div>
        </details>
      )}
      <section aria-labelledby="input-heading" className="space-y-2">
        <h2 id="input-heading" className="text-base">
          Your instructions
        </h2>
        <div className="rounded-xl bg-muted p-4 text-sm wrap-anywhere whitespace-pre-wrap">
          {run.input}
        </div>
      </section>
    </>
  );
}
