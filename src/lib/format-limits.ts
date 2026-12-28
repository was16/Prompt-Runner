type RequestLimits = { perMinute?: number; perDay?: number };

/** For example "15 a minute, 500 a day". Null means that the tier does not exist. */
export function formatLimits(limits: RequestLimits | null): string {
  if (!limits) return "Not available";
  const parts = [
    limits.perMinute && `${limits.perMinute.toLocaleString("en-US")} a minute`,
    limits.perDay && `${limits.perDay.toLocaleString("en-US")} a day`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Not published";
}
