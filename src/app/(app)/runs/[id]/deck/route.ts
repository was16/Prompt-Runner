import { notFound, redirect } from "next/navigation";

import { getDeckUrl } from "@/server/runs/runs-service";

export async function GET(_request: Request, { params }: RouteContext<"/runs/[id]/deck">) {
  const url = await getDeckUrl((await params).id);
  if (!url) notFound();
  redirect(url);
}
