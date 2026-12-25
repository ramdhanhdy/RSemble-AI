// A small local server that speaks just enough of the two wire formats to stand in for the real services.
import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";

export interface Received {
  path: string;
  headers: IncomingHttpHeaders;
  body: Record<string, any>;
}

export type Answer = { pieces: string[]; stop?: "length"; hang?: boolean; drop?: boolean } | { status: number; body: string };

const event = (data: object, name?: string) => `${name ? `event: ${name}\n` : ""}data: ${JSON.stringify(data)}\n\n`;

function* anthropicEvents(pieces: string[], stop = "stop") {
  const usage = { input_tokens: 1, output_tokens: 1 };
  yield event({ type: "message_start", message: { id: "m", type: "message", role: "assistant", content: [], model: "x", usage } }, "message_start");
  yield event({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }, "content_block_start");
  for (const text of pieces) {
    yield event({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text } }, "content_block_delta");
  }
  yield event({ type: "content_block_stop", index: 0 }, "content_block_stop");
  yield event({ type: "message_delta", delta: { stop_reason: stop === "length" ? "max_tokens" : "end_turn" }, usage }, "message_delta");
  yield event({ type: "message_stop" }, "message_stop");
}

function* completionEvents(pieces: string[], stop = "stop") {
  const chunk = (delta: object, finish_reason: string | null = null) =>
    event({ id: "c", object: "chat.completion.chunk", created: 1, model: "x", choices: [{ index: 0, delta, finish_reason }] });
  for (const content of pieces) yield chunk({ role: "assistant", content });
  yield chunk({}, stop);
  yield "data: [DONE]\n\n";
}

export async function startStandIn(answer: (request: Received) => Answer) {
  const received: Received[] = [];
  let hungUp = 0;
  const server = createServer(async (request, response) => {
    let text = "";
    for await (const piece of request) text += piece;
    const item = { path: request.url!, headers: request.headers, body: JSON.parse(text) };
    received.push(item);
    const reply = answer(item);
    if ("status" in reply) {
      response.writeHead(reply.status, { "content-type": "application/json" }).end(reply.body);
      return;
    }
    response.on("close", () => {
      if (!response.writableEnded) hungUp++;
    });
    response.writeHead(200, { "content-type": "text/event-stream" });
    const events = item.path.startsWith("/v1/messages") ? anthropicEvents : completionEvents;
    for (const line of events(reply.pieces, reply.stop)) {
      response.write(line);
      if (reply.hang) return;
      // The piece goes out first, so the drop comes in the middle of the answer.
      if (reply.drop) return void setTimeout(() => response.destroy(), 50);
    }
    response.end();
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    received,
    hungUp: () => hungUp,
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}
