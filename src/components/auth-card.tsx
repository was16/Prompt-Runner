import type { ReactNode } from "react";

import { Logo } from "@/components/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type AuthCardProps = { title: string; description: string; children: ReactNode };

export function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-sidebar p-6">
      <p className="flex items-center gap-2.5 font-heading text-xl font-medium">
        <Logo className="size-8" />
        Prompt Runner
      </p>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>{title}</h1>
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}
