import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { IntegrationId } from "@/config/integrations";
import { listIntegrations } from "@/server/integrations/integrations-service";

export const metadata: Metadata = { title: "Integrations" };

const USES: Record<IntegrationId, string> = {
  anthropic: "Runs templates with Claude",
  openai: "Runs templates with GPT",
  gemini: "Runs templates with Gemini",
  ollama: "Runs templates on your own server",
  resend: "Sends each result by email",
};

export default async function IntegrationsPage() {
  const integrations = await listIntegrations();
  return (
    <>
      <div className="space-y-1">
        <h1 className="text-3xl wrap-anywhere">Integrations</h1>
        <p className="text-sm text-muted-foreground">
          Keys are stored encrypted and used only by the server. The mock provider needs none.
        </p>
      </div>
      <ul className="grid gap-3.5 sm:grid-cols-2">
        {integrations.map(({ id, label, saved }) => (
          <li key={id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-sm">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-lg border bg-muted font-heading text-base font-medium"
              >
                {label[0]}
              </span>
              <h2 className="flex-1 text-base">{label}</h2>
              <Badge variant={saved ? "secondary" : "outline"}>{saved ? "Set up" : "Not set up"}</Badge>
            </div>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 text-muted-foreground wrap-anywhere">{saved?.hint ?? USES[id]}</span>
              <Button asChild variant="outline">
                <Link href={`/admin/integrations/${id}`} aria-label={`${saved ? "Manage" : "Set up"} ${label}`}>
                  {saved ? "Manage" : "Set up"}
                </Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
