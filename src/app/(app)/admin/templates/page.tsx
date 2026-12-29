import type { Metadata } from "next";
import Link from "next/link";

import { TemplateBanner } from "@/components/template-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBannerUrls } from "@/server/templates/banner-service";
import { listTemplates } from "@/server/templates/templates-service";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const templates = await listTemplates();
  const urls = await getBannerUrls(templates.flatMap(({ bannerPath }) => bannerPath ?? []));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl wrap-anywhere">Templates</h1>
        <Button asChild>
          <Link href="/admin/templates/new">New template</Link>
        </Button>
      </div>
      {templates.length === 0 ? (
        <p className="text-sm text-muted-foreground">There are no templates yet.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card text-sm">
          {templates.map(({ id, name, active, bannerPath, current }) => (
            <li key={id}>
              <Link
                href={`/admin/templates/${id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 -outline-offset-2 hover:bg-muted"
              >
                <TemplateBanner
                  url={(bannerPath && urls.get(bannerPath)) || null}
                  className="aspect-5/2 w-20 shrink-0 rounded-md"
                />
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block font-medium wrap-anywhere">{name}</span>
                  {current && (
                    <span className="block text-muted-foreground wrap-anywhere">
                      {`${current.provider} / ${current.model}, version ${current.version}`}
                    </span>
                  )}
                </span>
                <Badge variant={active ? "secondary" : "outline"}>{active ? "Active" : "Inactive"}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
