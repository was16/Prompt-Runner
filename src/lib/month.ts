/** Months are "YYYY-MM" in UTC, like every date in the app. */
const PATTERN = /^20\d{2}-(0[1-9]|1[0-2])$/;

export const currentMonth = (now = new Date()) => now.toISOString().slice(0, 7);

/** Anything invalid or in the future becomes the current month. */
export function parseMonth(value: unknown, now = new Date()): string {
  const current = currentMonth(now);
  return typeof value === "string" && PATTERN.test(value) && value <= current ? value : current;
}

export function addMonths(month: string, count: number): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7);
}

/** First instant of the month. */
export const startOfMonth = (month: string) => `${month}-01T00:00:00.000Z`;

export const formatMonth = (month: string) =>
  new Date(startOfMonth(month)).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
