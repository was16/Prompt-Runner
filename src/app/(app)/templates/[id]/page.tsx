import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TemplateBanner } from "@/components/template-banner";
import { getBannerUrl } from "@/server/templates/banner-service";
import { getRunnableTemplate } from "@/server/templates/templates-service";

import { RunForm } from "./run-form";

export const metadata: Metadata = { title: "Template" };

/** Seconds. Also covers the work that the run action does after responding. */
export const maxDuration = 300;

export default async function TemplatePage({ params }: PageProps<"/templates/[id]">) {
  const template = await getRunnableTemplate((await params).id);
  if (!template) notFound();
  const bannerUrl = await getBannerUrl(template.bannerPath);
  return (
    <>
      {bannerUrl && <TemplateBanner url={bannerUrl} />}
      <h1 className="text-xl font-semibold wrap-anywhere">{template.name}</h1>
      <RunForm templateId={template.id} external={template.externalProvider} />
    </>
  );
}
