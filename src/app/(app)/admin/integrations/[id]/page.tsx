import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MODEL_PRICES } from "@/config/llm-pricing";
import { formatDate } from "@/lib/format-date";
import { getIntegration } from "@/server/integrations/integrations-service";

import { RemoveForm, SettingsForm, TestForm } from "./integration-forms";

export const metadata: Metadata = { title: "Integration" };

/** The test waits up to 60 seconds for a model. */
export const maxDuration = 90;

export default async function IntegrationPage({ params }: PageProps<"/admin/integrations/[id]">) {
  const integration = await getIntegration((await params).id);
  if (!integration) notFound();
  const { id, label, secret, saved } = integration;
  const models = MODEL_PRICES.filter(({ provider }) => provider === id).map(({ model }) => model);

  return (
    <>
      <div className="space-y-1">
        <Link href="/admin/integrations" className="text-sm underline underline-offset-4">
          All integrations
        </Link>
        <h1 className="text-xl font-semibold">{label}</h1>
        <p className="text-sm text-muted-foreground wrap-anywhere">
          {saved
            ? `Set up: ${saved.hint} · ${formatDate(saved.updatedAt)} · ${saved.updatedBy ?? "Deleted user"}`
            : "Not set up"}
        </p>
      </div>

      <section aria-labelledby="settings-heading" className="space-y-3 border-t pt-6">
        <h2 id="settings-heading" className="font-medium">
          {saved ? "Replace" : "Set up"}
        </h2>
        <SettingsForm
          id={id}
          secret={secret}
          address={secret === "address" ? saved?.hint : undefined}
          sender={saved?.sender ?? undefined}
        />
      </section>

      {saved && (
        <>
          <section aria-labelledby="test-heading" className="space-y-3 border-t pt-6">
            <h2 id="test-heading" className="font-medium">
              Test
            </h2>
            <TestForm id={id} models={models} />
          </section>
          <section aria-labelledby="remove-heading" className="space-y-3 border-t pt-6">
            <h2 id="remove-heading" className="font-medium">
              Remove
            </h2>
            <p className="text-sm">
              {id === "resend"
                ? "Runs will finish without sending an email."
                : "Runs of templates that use this provider will fail."}
            </p>
            <RemoveForm id={id} />
          </section>
        </>
      )}
    </>
  );
}
