import type { ReactNode } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type AuthCardProps = { title: string; description: string; children: ReactNode };

export function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <main className="m-auto w-full max-w-sm space-y-4 p-6">
      <p className="text-center text-sm font-medium text-muted-foreground">Prompt Runner</p>
      <Card>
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
