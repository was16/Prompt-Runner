// Mailpit, the mail catcher of the local Supabase stack. Port set in supabase/config.jsonc.
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54424";

/** Links in every email sent to the address, newest first. */
export async function linksSentTo(email: string): Promise<string[]> {
  const query = encodeURIComponent(`to:"${email}"`);
  const search = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`).then((r) => r.json());
  return Promise.all(
    search.messages.map(async ({ ID }: { ID: string }) => {
      const message = await fetch(`${MAILPIT_URL}/api/v1/message/${ID}`).then((r) => r.json());
      const href = /href="([^"]+)"/.exec(message.HTML)?.[1];
      if (!href) throw new Error("The email has no link");
      return href.replaceAll("&amp;", "&");
    }),
  );
}

export async function waitForLinks(email: string, count: number): Promise<string[]> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const links = await linksSentTo(email);
    if (links.length >= count) return links;
    if (Date.now() > deadline) throw new Error(`Expected ${count} emails, found ${links.length}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
