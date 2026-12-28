import { Alert, AlertDescription } from "@/components/ui/alert";
import type { ActionResult } from "@/lib/action-result";

export function FormMessage({ result }: { result: ActionResult | null }) {
  if (!result?.message) return null;
  return (
    <Alert variant={result.ok ? "default" : "destructive"} role={result.ok ? "status" : "alert"}>
      <AlertDescription>{result.message}</AlertDescription>
    </Alert>
  );
}
