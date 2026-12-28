import { z } from "zod";

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const PORTABLE_KEYWORDS = ["type", "description", "enum", "required", "additionalProperties"];

/**
 * Keeps only the JSON Schema keywords that every provider accepts. Limits such as maxLength are
 * dropped: field descriptions tell the model about them and Zod enforces them afterwards.
 */
export function toPortableSchema(schema: z.ZodType): Record<string, unknown> {
  return simplify(z.toJSONSchema(schema) as JsonSchema);
}

type JsonSchema = {
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  [keyword: string]: unknown;
};

function simplify(schema: JsonSchema): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const keyword of PORTABLE_KEYWORDS) {
    if (schema[keyword] !== undefined) result[keyword] = schema[keyword];
  }
  if (schema.properties) {
    result.properties = Object.fromEntries(
      Object.entries(schema.properties).map(([name, property]) => [name, simplify(property)]),
    );
  }
  if (schema.items) result.items = simplify(schema.items);
  return result;
}
