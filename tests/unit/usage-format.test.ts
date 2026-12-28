import { expect, test } from "vitest";

import { formatCost, formatCount } from "@/lib/format-usage";
import { addMonths, formatMonth, parseMonth, startOfMonth } from "@/lib/month";
import { parsePage } from "@/lib/parse-page";

const now = new Date("2026-12-31T23:30:00-03:00"); // Already January in UTC.

test("months are read in UTC, and invalid or future ones become the current month", () => {
  expect(parseMonth("2026-12", now)).toBe("2026-12");
  expect(parseMonth("2027-01", now)).toBe("2027-01");
  for (const value of ["2027-02", "2026-13", "2026-00", "2026-1", "1999-12", "x", "", undefined, ["2026-12"]]) {
    expect(parseMonth(value, now), String(value)).toBe("2027-01");
  }
});

test("month arithmetic crosses years", () => {
  expect(addMonths("2026-12", 1)).toBe("2027-01");
  expect(addMonths("2026-01", -1)).toBe("2025-12");
  expect(addMonths("2026-03", -11)).toBe("2025-04");
  expect(startOfMonth("2026-02")).toBe("2026-02-01T00:00:00.000Z");
  expect(formatMonth("2026-02")).toBe("February 2026");
});

test.each([
  [0, "$0.00"],
  [0.000012, "$0.000012"],
  [0.0008, "$0.0008"],
  [0.017, "$0.017"],
  [0.5, "$0.50"],
  [1234.567, "$1,234.57"],
])("%d dollars are shown as %s", (value, expected) => {
  expect(formatCost(value)).toBe(expected);
});

test("counts and pages", () => {
  expect(formatCount(1234567)).toBe("1,234,567");
  expect(parsePage("3")).toBe(3);
  for (const value of ["0", "-1", "1.5", "x", undefined, ["1", "2"]]) expect(parsePage(value)).toBe(1);
});
