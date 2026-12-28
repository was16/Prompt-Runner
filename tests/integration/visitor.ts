import { inject } from "vitest";

export type Page = { status: number; path: string; html: string };
export type Form = { path: string; fields: [string, string][] };

const decode = (value: string) =>
  value
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

const attribute = (tag: string, name: string) => {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return match ? decode(match[1]) : undefined;
};

/**
 * A browser without JavaScript: keeps cookies, follows redirects and submits forms.
 * It uses the app exactly as served, so the real pages, actions and proxy are under test.
 */
export class Visitor {
  private cookies = new Map<string, string>();
  private readonly appUrl = inject("appUrl");

  async open(path: string): Promise<Page> {
    return this.request(path, { method: "GET" });
  }

  /** Reads the form whose submit button contains the given text. */
  form(page: Page, button: string): Form {
    const forms = page.html.match(/<form[\s\S]*?<\/form>/g) ?? [];
    const html = forms.find((form) => form.includes(button));
    if (!html) throw new Error(`No form with "${button}" on ${page.path}`);
    const fields = (html.match(/<input[^>]*>/g) ?? [])
      .filter((tag) => attribute(tag, "type") === "hidden")
      .map((tag): [string, string] => [attribute(tag, "name") ?? "", attribute(tag, "value") ?? ""]);
    return { path: page.path, fields };
  }

  /** Returns the redirect itself: it can point to another server, which must not get our cookies. */
  async redirectFrom(path: string): Promise<{ status: number; location: string | null }> {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    const response = await fetch(new URL(path, this.appUrl), {
      headers: { cookie },
      redirect: "manual",
    });
    return { status: response.status, location: response.headers.get("location") };
  }

  async submit(form: Form, values: Record<string, string | File> = {}): Promise<Page> {
    const body = new FormData();
    for (const [name, value] of form.fields) if (!(name in values)) body.append(name, value);
    for (const [name, value] of Object.entries(values)) body.append(name, value);
    return this.request(form.path, { method: "POST", body, headers: { origin: this.appUrl } });
  }

  async signIn(email: string, password: string): Promise<Page> {
    const login = await this.open("/login");
    return this.submit(this.form(login, "Sign in"), { email, password });
  }

  private async request(path: string, init: RequestInit): Promise<Page> {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    const response = await fetch(new URL(path, this.appUrl), {
      ...init,
      headers: { ...init.headers, cookie },
      redirect: "manual",
    });
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(";");
      const separator = pair.indexOf("=");
      const name = pair.slice(0, separator);
      if (/max-age=0/i.test(header)) this.cookies.delete(name);
      else this.cookies.set(name, pair.slice(separator + 1));
    }
    const location = response.headers.get("location");
    if (location) {
      const target = new URL(location, this.appUrl);
      return this.request(target.pathname + target.search, { method: "GET" });
    }
    return { status: response.status, path, html: await response.text() };
  }
}
