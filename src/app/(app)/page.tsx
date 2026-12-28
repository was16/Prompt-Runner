import { requireUser } from "@/server/auth/current-user";

export default async function HomePage() {
  await requireUser();
  return (
    <div className="space-y-1">
      <h1 className="text-xl font-semibold">Welcome</h1>
      <p className="text-sm text-muted-foreground">You are signed in. Templates will appear here.</p>
    </div>
  );
}
