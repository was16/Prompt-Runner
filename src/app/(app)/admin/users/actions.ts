"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { inviteUser } from "@/server/users/users-service";

export async function inviteUserAction(
  _state: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const result = await inviteUser(form.get("email"));
  if (result.ok) revalidatePath("/admin/users");
  return result;
}
