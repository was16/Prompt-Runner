import type { Metadata } from "next";
import { cookies } from "next/headers";

import { COOKIES, parseAppFont, parseTheme } from "@/config/appearance";

import "@fontsource-variable/figtree";
import "@fontsource-variable/inter";
import "@fontsource-variable/lora";
import "@fontsource-variable/outfit";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Prompt Runner", template: "%s · Prompt Runner" },
  description: "Run curated prompts and get the result as text and a PowerPoint deck.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const store = await cookies();
  return (
    <html
      lang="en"
      data-theme={parseTheme(store.get(COOKIES.theme)?.value)}
      data-font={parseAppFont(store.get(COOKIES.font)?.value)}
      className="h-full antialiased"
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
