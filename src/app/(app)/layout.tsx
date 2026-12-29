import { cookies } from "next/headers";

import { AppShell } from "@/components/shell/app-shell";
import { COOKIES, parseMenuCollapsed } from "@/config/appearance";
import { requireUser } from "@/server/auth/current-user";
import { listRecentRuns } from "@/server/runs/runs-service";

const RECENT_RUNS = 4;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // For the menu only. Each page checks access itself: layouts do not re-run on navigation.
  const user = await requireUser();
  const [recent, store] = await Promise.all([listRecentRuns(RECENT_RUNS), cookies()]);
  return (
    <AppShell
      email={user.email}
      admin={user.role === "admin"}
      recent={recent}
      startCollapsed={parseMenuCollapsed(store.get(COOKIES.menu)?.value)}
    >
      {children}
    </AppShell>
  );
}
