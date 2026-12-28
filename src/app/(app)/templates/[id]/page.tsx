import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TemplateBanner } from "@/components/template-banner";
import { getBannerUrl } from "@/server/templates/banner-service";
import { getAvailableTemplate } from "@/server/templates/templates-service";

export const metadata: Metadata = { title: "Template" };

export default async function TemplatePage({ params }: PageProps<"/templates/[id]">) {
  const template = await getAvailableTemplate((await params).id);
  if (!template) notFound();
  const bannerUrl = await getBannerUrl(template.bannerPath);
  return (
    <>
      {bannerUrl && <TemplateBanner url={bannerUrl} />}
      <h1 className="text-xl font-semibold wrap-anywhere">{template.name}</h1>
      <p className="text-sm text-muted-foreground">Running templates is coming soon.</p>
    </>
  );
}
