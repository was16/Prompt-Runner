import { Badge } from "@/components/ui/badge";

const LABELS: Record<string, string> = {
  queued: "Queued",
  running: "Running",
  done: "Done",
  failed: "Failed",
};

export function RunStatus({ status }: { status: string }) {
  const variant = status === "failed" ? "destructive" : status === "done" ? "secondary" : "outline";
  return <Badge variant={variant}>{LABELS[status] ?? status}</Badge>;
}
