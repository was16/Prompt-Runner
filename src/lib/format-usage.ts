export const formatCount = (value: number) => value.toLocaleString("en-US");

/** US dollars. Small amounts keep more decimals, because a single run often costs less than a cent. */
export function formatCost(value: number): string {
  const decimals = value === 0 || value >= 1 ? 2 : value >= 0.01 ? 4 : 6;
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: decimals,
  });
}
