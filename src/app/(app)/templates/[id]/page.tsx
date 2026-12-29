import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { listAvailableTemplates } from "@/server/templates/templates-service";

import { NewRun } from "./new-run";

export const metadata: Metadata = { title: "New run" };

/** Seconds. Also covers the work that the run action does after responding. */
export const maxDuration = 300;

export default async function TemplatePage({ params }: PageProps<"/templates/[id]">) {
  const { id } = await params;
  const templates = await listAvailableTemplates();
  if (!templates.some((template) => template.id === id)) notFound();
  return <NewRun templates={templates} startId={id} />;
}
