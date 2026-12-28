import type { Metadata } from "next";

import { requireAdmin } from "@/server/auth/current-user";

import { NewTemplateForm } from "./new-template-form";

export const metadata: Metadata = { title: "New template" };

export default async function NewTemplatePage() {
  await requireAdmin();
  return (
    <>
      <h1 className="text-xl font-semibold">New template</h1>
      <NewTemplateForm />
    </>
  );
}
