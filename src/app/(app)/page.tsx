import { listAvailableTemplates } from "@/server/templates/templates-service";

import { NewRun } from "./templates/[id]/new-run";

/** Seconds. Also covers the work that the run action does after responding. */
export const maxDuration = 300;

export default async function HomePage() {
  const templates = await listAvailableTemplates();
  if (templates.length === 0) {
    return (
      <>
        <h1 className="text-3xl">New run</h1>
        <p className="text-sm text-muted-foreground">There are no templates available yet.</p>
      </>
    );
  }
  return <NewRun templates={templates} startId={templates[0].id} />;
}
