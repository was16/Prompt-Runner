import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export type SentEmail = {
  to: string;
  subject: string;
  text: string;
  attachments: { filename: string; content: string }[];
};

/**
 * Stands in for Resend's API. Recipients that start with `refused` are rejected, as Resend does
 * for unverified domains. GET returns every accepted email.
 */
export async function startFakeResend() {
  const sent: SentEmail[] = [];
  const server = createServer(async (request, response) => {
    const reply = (status: number, body: unknown) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };
    if (request.method === "GET") return reply(200, sent);

    let raw = "";
    for await (const chunk of request) raw += chunk;
    const email: SentEmail = JSON.parse(raw);
    if (email.to.startsWith("refused")) {
      const message = `secret provider detail about ${email.to}`;
      return reply(403, { statusCode: 403, name: "validation_error", message });
    }
    sent.push(email);
    reply(200, { id: `message-${sent.length}` });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
