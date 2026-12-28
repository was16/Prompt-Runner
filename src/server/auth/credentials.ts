import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 10;
/** Supabase hashes with bcrypt, which ignores everything after 72 bytes. */
const PASSWORD_MAX_BYTES = 72;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Enter a valid email address.")
  .pipe(z.email("Enter a valid email address."));

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .refine((value) => Buffer.byteLength(value) <= PASSWORD_MAX_BYTES, "This password is too long.");

/** The only links the app accepts. Sign-up links are deliberately missing. */
export const confirmLinkSchema = z.object({
  type: z.enum(["invite", "recovery"]),
  token_hash: z.string().min(1).max(500),
});
