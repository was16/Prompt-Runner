import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Prompt Runner", template: "%s · Prompt Runner" },
  description: "Run curated prompts and get the result as text and a PowerPoint deck.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
