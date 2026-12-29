import type { Metadata } from "next";

import { requireAdmin } from "@/server/auth/current-user";
import { listReadyProviders } from "@/server/integrations/integrations-service";

import { NewTemplateForm } from "./new-template-form";

export const metadata: Metadata = { title: "New template" };

export default async function NewTemplatePage() {
  await requireAdmin();
  return (
    <>
      <h1 className="text-3xl wrap-anywhere">New template</h1>
      <NewTemplateForm readyProviders={await listReadyProviders()} />
    </>
  );
}
