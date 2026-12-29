import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MODEL_PRICES, PRICES_CHECKED_ON } from "@/config/llm-pricing";
import { formatDate } from "@/lib/format-date";
import { formatLimits } from "@/lib/format-limits";
import { formatCost } from "@/lib/format-usage";
import { getIntegration } from "@/server/integrations/integrations-service";

import { RemoveForm, SettingsForm, TestForm } from "./integration-forms";

export const metadata: Metadata = { title: "Integration" };

/** The test waits up to 60 seconds for a model. */
export const maxDuration = 90;

export default async function IntegrationPage({ params }: PageProps<"/admin/integrations/[id]">) {
  const integration = await getIntegration((await params).id);
  if (!integration) notFound();
  const { id, label, secret, saved } = integration;
  const models = MODEL_PRICES.filter(({ provider }) => provider === id);

  return (
    <>
      <div className="space-y-1">
        <Link href="/admin/integrations" className="text-sm underline underline-offset-4">
          All integrations
        </Link>
        <h1 className="text-3xl wrap-anywhere">{label}</h1>
        <p className="text-sm text-muted-foreground wrap-anywhere">
          {saved
            ? `Set up: ${saved.hint} · ${formatDate(saved.updatedAt)} · ${saved.updatedBy ?? "Deleted user"}`
            : "Not set up"}
        </p>
      </div>

      <section aria-labelledby="settings-heading" className="space-y-3 rounded-xl border bg-card p-5">
        <h2 id="settings-heading" className="text-lg">
          {saved ? "Replace" : "Set up"}
        </h2>
        <SettingsForm
          id={id}
          secret={secret}
          address={secret === "address" ? saved?.hint : undefined}
          sender={saved?.sender ?? undefined}
        />
      </section>

      {models.length > 0 && (
        <section aria-labelledby="models-heading" className="space-y-3 rounded-xl border bg-card p-5">
          <h2 id="models-heading" className="text-lg">
            Models
          </h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Model</TableHead>
                <TableHead>Free tier requests</TableHead>
                <TableHead>First paid tier requests</TableHead>
                <TableHead>Paid price, input / output</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {models.map(({ model, input, output, freeTier, paidTier }) => (
                <TableRow key={model}>
                  <TableCell>{model}</TableCell>
                  <TableCell>{formatLimits(freeTier)}</TableCell>
                  <TableCell>{formatLimits(paidTier)}</TableCell>
                  <TableCell>{`${formatCost(input)} / ${formatCost(output)}`}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground">
            {`Prices are per million tokens. Checked on ${PRICES_CHECKED_ON}. Limits vary by account and can change.`}
            {id === "gemini" && (
              <>
                {" Google does not publish them, so these are third-party readings. "}
                <a
                  href="https://aistudio.google.com/rate-limit"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4"
                >
                  See the limits of your account
                </a>
                . Google may use text sent through the free tier to improve its products.
              </>
            )}
          </p>
        </section>
      )}

      {saved && (
        <>
          <section aria-labelledby="test-heading" className="space-y-3 rounded-xl border bg-card p-5">
            <h2 id="test-heading" className="text-lg">
              Test
            </h2>
            <TestForm id={id} models={models.map(({ model }) => model)} />
          </section>
          <section aria-labelledby="remove-heading" className="space-y-3 rounded-xl border bg-card p-5">
            <h2 id="remove-heading" className="text-lg">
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
