import { z } from "zod";

import { INTEGRATION_IDS } from "@/config/integrations";
import { LIMITS } from "@/config/limits";

export const integrationIdSchema = z.enum(INTEGRATION_IDS);

export const apiKeySchema = z
  .string({ error: "Enter the key." })
  .trim()
  .min(1, "Enter the key.")
  // The last four characters are shown, so a short value would give too much away.
  .min(12, "This key is too short. Copy it again.")
  .max(LIMITS.apiKey, "This key is too long. Copy it again.")
  // Anything else cannot be sent in an HTTP header.
  .regex(/^[\x21-\x7e]+$/, "This key contains spaces or special characters. Copy it again.");

const ADDRESS = "Enter an address such as http://localhost:11434.";

export const serverAddressSchema = z
  .string({ error: ADDRESS })
  .trim()
  .max(LIMITS.serverAddress, ADDRESS)
  .transform((value, context) => {
    const url = URL.canParse(value) ? new URL(value) : null;
    const accepted =
      url &&
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash;
    if (!accepted) {
      context.addIssue({ code: "custom", message: ADDRESS });
      return z.NEVER;
    }
    return url.href.replace(/\/+$/, "");
  });

const SENDER = "Enter a sender such as Prompt Runner <runs@your-domain.com>.";

export const senderSchema = z
  .string({ error: SENDER })
  .trim()
  .max(LIMITS.sender, SENDER)
  .refine((value) => {
    const named = /^[^<>\p{Cc}]+ <([^<>]+)>$/u.exec(value);
    return z.email().safeParse(named ? named[1] : value).success;
  }, SENDER);

export const keyHint = (key: string) => `…${key.slice(-4)}`;
