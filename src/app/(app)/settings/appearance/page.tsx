import type { Metadata } from "next";
import { cookies } from "next/headers";

import { COOKIES, parseAppFont, parseTheme } from "@/config/appearance";
import { requireUser } from "@/server/auth/current-user";

import { AppearanceForm } from "./appearance-form";

export const metadata: Metadata = { title: "Appearance" };

export default async function AppearancePage() {
  await requireUser();
  const store = await cookies();
  return (
    <>
      <div className="space-y-1">
        <h1 className="text-3xl">Appearance</h1>
        <p className="text-sm text-muted-foreground">
          For this browser only. The slides have their own color and font.
        </p>
      </div>
      <AppearanceForm
        startTheme={parseTheme(store.get(COOKIES.theme)?.value)}
        startFont={parseAppFont(store.get(COOKIES.font)?.value)}
      />
    </>
  );
}
