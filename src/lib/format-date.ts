/** For example "Dec 28, 2026", in UTC. */
export function formatDay(value: string): string {
  return new Date(value).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });
}

export function formatDate(value: string): string {
  const date = new Date(value).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  return `${date} UTC`;
}
