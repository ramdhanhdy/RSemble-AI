import { type ModelGateway, type ModelRequest, ModelError } from "../src/server/models/gateway.ts";
import { JUDGE_SYSTEM } from "../src/server/judging/request.ts";
import type { ModelUse } from "../src/shared/types.ts";

export const use = (name: string, service = "openrouter"): ModelUse => ({
  service,
  modelId: `vendor/${name.toLowerCase().replaceAll(" ", "-")}`,
  name,
  effort: "high",
});

export const JUDGE = use("Zephyr Judge", "chatgpt");

export interface SentRequest {
  model: ModelUse;
  request: ModelRequest;
}

type Reply = string | Error | ((request: ModelRequest) => string | Promise<string>);

/** Answers from a script: a fixed reply per model name, and a list of replies for the judge. */
export function scriptedGateway(answers: Record<string, Reply>, judgeReplies: Reply[] = []) {
  const sent: SentRequest[] = [];
  const judged: ModelRequest[] = [];
  const gateway: ModelGateway = {
    list: async () => ({ models: [], services: [] }),
    test: async () => ({ ok: true, message: "" }),
    async stream(model, request, { signal, onText }) {
      signal.throwIfAborted();
      sent.push({ model, request });
      let reply: Reply | undefined = answers[model.name];
      if (request.system === JUDGE_SYSTEM) {
        judged.push(request);
        reply = judgeReplies[judged.length - 1];
      }
      if (reply === undefined) throw new ModelError("The script has no reply left.");
      if (reply instanceof Error) throw reply;
      const text = typeof reply === "string" ? reply : await reply(request);
      signal.throwIfAborted();
      onText?.(text);
      return text;
    },
  };
  return { gateway, sent, judged };
}

/** Reads which answer text sits under which label in a request to the judge. */
export function labelsIn(prompt: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [, label, text] of prompt.matchAll(/^--- (Answer [A-Z]+) starts \[\w+\] ---\n([\s\S]*?)\n--- \1 ends \[\w+\] ---$/gm)) {
    found.set(label!, text!);
  }
  return found;
}

/** A valid judge reply that scores each answer text as given. */
export function judgeReply(scores: Record<string, number>) {
  return (request: ModelRequest) =>
    JSON.stringify({
      answers: [...labelsIn(request.prompt)].map(([label, text]) => ({
        label: label.replace("Answer ", ""),
        score: scores[text],
        reason: `Reason for ${text}`,
        good: `Good in ${text}`,
        missed: `Missed in ${text}`,
      })),
      agree: ["They agree on one thing."],
      differ: ["They differ on another."],
    });
}
