import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

type ChatBody = { model: string; messages: { role: string; content: string }[] };

const deck = {
  title: "Fake deck",
  slides: [{ title: "Only slide", layout: "bullets", items: [{ label: "", text: "From the <b>fake</b> model" }], notes: "" }],
};

/**
 * Speaks just enough of the Ollama API to drive the whole app. The model name picks the behavior:
 * `valid`, `invalid`, `flaky` (invalid once), `error`, `slow` or `check` (the connection test). GET /requests returns what it got.
 */
export async function startFakeOllama() {
  const requests: ChatBody[] = [];

  const server = createServer(async (request, response) => {
    const reply = (status: number, body: unknown) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };
    if (request.method === "GET") return reply(200, requests);

    let raw = "";
    for await (const chunk of request) raw += chunk;
    const body: ChatBody = JSON.parse(raw);
    requests.push(body);

    if (body.model === "error") return reply(500, { error: "secret provider detail" });
    if (body.model === "slow") await new Promise((resolve) => setTimeout(resolve, 3_000));
    const isRetry = body.messages.at(-1)?.content.includes("Your previous answer was rejected");
    const valid = body.model !== "invalid" && (body.model !== "flaky" || isRetry);
    reply(200, {
      message: { role: "assistant", content: valid ? JSON.stringify(body.model === "check" ? { answer: "ready" } : deck) : "not json" },
      done_reason: "stop",
      prompt_eval_count: 100,
      eval_count: 10,
    });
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
