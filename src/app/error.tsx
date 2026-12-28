"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage() {
  return (
    <main className="m-auto space-y-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">The page could not be loaded.</p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </main>
  );
}
