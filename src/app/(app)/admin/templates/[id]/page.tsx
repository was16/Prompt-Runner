import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { TemplateBanner } from "@/components/template-banner";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format-date";
import { listReadyProviders } from "@/server/integrations/integrations-service";
import { getBannerUrl } from "@/server/templates/banner-service";
import { getTemplate } from "@/server/templates/templates-service";

import { BannerForms, TemplateForm } from "./template-forms";

export const metadata: Metadata = { title: "Edit template" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-5">
      <h2 className="text-lg">{title}</h2>
      {children}
    </section>
  );
}

export default async function EditTemplatePage({ params }: PageProps<"/admin/templates/[id]">) {
  const template = await getTemplate((await params).id);
  if (!template) notFound();
  const bannerUrl = await getBannerUrl(template.bannerPath);
  const readyProviders = await listReadyProviders();
  const { current } = template;

  return (
    <>
      <div className="space-y-1">
        <Link href="/admin/templates" className="text-sm underline underline-offset-4">
          All templates
        </Link>
        <h1 className="text-3xl wrap-anywhere">{template.name}</h1>
      </div>

      <TemplateForm
        templateId={template.id}
        version={current.version}
        readyProviders={readyProviders}
        current={{
          name: template.name,
          description: template.description,
          active: template.active,
          deckColor: template.deckColor,
          deckFont: template.deckFont,
          systemPrompt: current.system_prompt,
          provider: current.provider,
          model: current.model,
        }}
      />

      <Section title="Banner">
        <TemplateBanner url={bannerUrl} className="max-w-2xl" />
        <BannerForms templateId={template.id} hasBanner={template.bannerPath !== null} />
      </Section>

      <Section title="Version history">
        <ol className="divide-y text-sm">
          {template.versions.map((version) => (
            <li key={version.id} className="py-3">
              <details>
                <summary className="cursor-pointer">
                  <span className="font-medium">Version {version.version}</span>{" "}
                  {version.id === current.id && <Badge variant="secondary">Current</Badge>}{" "}
                  <span className="text-muted-foreground">
                    {`${version.provider} / ${version.model} · ${formatDate(version.created_at)} · ${version.author?.email ?? "Deleted user"}`}
                  </span>
                </summary>
                <pre className="mt-3 rounded-md bg-muted p-3 font-mono text-xs wrap-anywhere whitespace-pre-wrap">
                  {version.system_prompt}
                </pre>
              </details>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}
