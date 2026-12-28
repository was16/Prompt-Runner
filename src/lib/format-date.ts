export function formatDate(value: string): string {
  const date = new Date(value).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  return `${date} UTC`;
}
