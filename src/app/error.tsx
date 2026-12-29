"use client";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function ErrorPage() {
  return (
    <main className="m-auto flex flex-col items-center space-y-3 p-6 text-center">
      <Logo className="size-10" />
      <h1 className="text-2xl">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">The page could not be loaded.</p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </main>
  );
}
