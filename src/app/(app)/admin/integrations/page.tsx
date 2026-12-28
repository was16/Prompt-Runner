import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { listIntegrations } from "@/server/integrations/integrations-service";

export const metadata: Metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  const integrations = await listIntegrations();
  return (
    <>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Integrations</h1>
        <p className="text-sm text-muted-foreground">
          Keys are stored encrypted and used only by the server. The mock provider needs none.
        </p>
      </div>
      <ul className="divide-y rounded-lg border text-sm">
        {integrations.map(({ id, label, saved }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
            <Link href={`/admin/integrations/${id}`} className="font-medium underline underline-offset-4">
              {label}
            </Link>
            <Badge variant={saved ? "secondary" : "outline"}>{saved ? "Set up" : "Not set up"}</Badge>
            {saved && <span className="text-muted-foreground wrap-anywhere">{saved.hint}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
