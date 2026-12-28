import Link from "next/link";

import { signOutAction } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/submit-button";
import { requireUser } from "@/server/auth/current-user";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // For the header only. Each page checks access itself: layouts do not re-run on navigation.
  const user = await requireUser();
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3 text-sm">
          <Link href="/" className="font-semibold">
            Prompt Runner
          </Link>
          <Link href="/runs" className="underline-offset-4 hover:underline">
            History
          </Link>
          {user.role === "admin" && (
            <nav aria-label="Admin" className="flex gap-4">
              <Link href="/admin/templates" className="underline-offset-4 hover:underline">
                Templates
              </Link>
              <Link href="/admin/users" className="underline-offset-4 hover:underline">
                Users
              </Link>
              <Link href="/admin/integrations" className="underline-offset-4 hover:underline">
                Integrations
              </Link>
              <Link href="/admin/usage" className="underline-offset-4 hover:underline">
                Usage
              </Link>
            </nav>
          )}
          <span className="ml-auto text-muted-foreground">{user.email}</span>
          <form action={signOutAction}>
            <SubmitButton variant="outline" size="sm">
              Sign out
            </SubmitButton>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-6 py-8">{children}</main>
    </>
  );
}
