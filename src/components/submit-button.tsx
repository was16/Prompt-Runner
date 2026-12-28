"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

export function SubmitButton(props: Omit<ComponentProps<typeof Button>, "type" | "disabled">) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending} {...props} />;
}
