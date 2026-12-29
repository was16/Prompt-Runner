import { getBannerUrls } from "@/server/templates/banner-service";
import type { listAvailableTemplates } from "@/server/templates/templates-service";

import { RunForm } from "./run-form";

type Props = { templates: Awaited<ReturnType<typeof listAvailableTemplates>>; startId: string };

export async function NewRun({ templates, startId }: Props) {
  const urls = await getBannerUrls(templates.flatMap(({ bannerPath }) => bannerPath ?? []));
  return (
    <div className="mx-auto max-w-3xl space-y-6 md:pt-6">
      <h1 className="text-3xl">What should the deck be about?</h1>
      <RunForm
        startId={startId}
        templates={templates.map(({ bannerPath, ...template }) => ({
          ...template,
          bannerUrl: (bannerPath && urls.get(bannerPath)) || null,
        }))}
      />
    </div>
  );
}
