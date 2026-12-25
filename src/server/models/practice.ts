// Practice mode: built-in models and a built-in judge that need no key and cost nothing.
import { setTimeout as pause } from "node:timers/promises";
import { COMBINE_SYSTEM, JUDGE_SYSTEM } from "../judging/request.ts";
import { ModelError, type ModelGateway, type ModelRequest } from "./gateway.ts";
import { listing, type ServiceState } from "./listing.ts";

const SERVICES: ServiceState[] = [
  { id: "practice", name: "Practice service", ready: true, status: "Ready. Practice mode needs no key.", needs: "" },
  {
    id: "locked",
    name: "Locked practice service",
    ready: false,
    status: "No key yet. This one stays locked, to show what a missing key looks like.",
    needs: "Needs a key",
  },
];

/** How each practice model writes, and how long it takes over a word compared with the others. */
const WRITERS: Record<string, { pace: number; write: (question: string) => string }> = {
  alder: {
    pace: 1,
    write: (question) =>
      `Start with what is certain. You asked: “${question}” The facts in the question point one way, and the rest is a choice about priorities.\n\n**What to do first:**\n\n1. Write down the one number that matters most.\n2. Check whether it moved for the reason you think it did.\n3. Decide by the end of the week, and say why.\n\nThis is a practice answer. No AI model wrote it.`,
  },
  birch: {
    pace: 1.3,
    write: () =>
      "Look at the parts before the total. A total can improve while every part of it gets worse, and that is the most common mistake with questions like this one.\n\nThis is a practice answer. No AI model wrote it.",
  },
  cedar: { pace: 0.7, write: () => "In short: probably yes, but test it on a small scale first.\n\nThis is a practice answer. No AI model wrote it." },
  maple: {
    pace: 1.6,
    write: () =>
      "There are two sides to this.\n\n| Choice | Speaks for it | Speaks against it |\n|---|---|---|\n| Act now | You learn sooner | You may have to undo it |\n| Wait | You keep your options | The problem grows |\n\nActing now is usually cheaper, as long as the step can be undone.\n\nThis is a practice answer. No AI model wrote it.",
  },
};
const PLAIN_WRITER = { pace: 1, write: () => "A short practice answer from a model you added yourself. No AI model wrote it." };

/** Fail whenever they are asked to answer. The broken judge also returns nonsense when it judges. */
const FAILING = new Set(["thorn", "broken-judge"]);

const ANSWER_BLOCK = /^--- Answer ([A-Z]+) starts \[(\w+)\] ---\n([\s\S]*?)\n--- Answer \1 ends \[\2\] ---$/gm;

/** A score from 2.5 to 4.9 that depends only on the question and the answer, never on who wrote it. */
function practiceScore(text: string): number {
  let sum = 7;
  for (const character of text) sum = (sum * 31 + character.codePointAt(0)!) % 1_000_003;
  return (25 + (sum % 25)) / 10;
}

function judgePractice(prompt: string): string {
  const question = prompt.slice(0, prompt.indexOf("--- Answer "));
  const answers = [...prompt.matchAll(ANSWER_BLOCK)].map(([, label, , text]) => ({
    label,
    score: practiceScore(question + text),
    reason: text!.length > 250 ? "Explains its reasoning and gives something to act on." : "Correct and brief.",
    good: text!.length > 250 ? "Clear steps that follow from the question." : "Gets to the point at once.",
    missed: text!.length > 250 ? "Longer than it needs to be." : "Does not explain how it got there.",
  }));
  return JSON.stringify({
    answers,
    agree: ["The question can be settled with what is already known."],
    differ: ["Some answers want to act at once. One wants a small test first."],
  });
}

const COMBINED =
  "Look at the parts before the total, because a total can improve while every part gets worse.\n\nThen take one step that can be undone, on a small scale, and decide by the end of the week.\n\nThis is a practice answer combined from the others. No AI model wrote it.";

function reply(modelId: string, { system, prompt }: ModelRequest): string {
  if (system === JUDGE_SYSTEM) return modelId === "broken-judge" ? "I would rather not say." : judgePractice(prompt);
  if (system === COMBINE_SYSTEM) return COMBINED;
  return (WRITERS[modelId] ?? PLAIN_WRITER).write(prompt);
}

/** `wordDelay` is the pause between words in milliseconds. */
export function createPracticeGateway(wordDelay = 15): ModelGateway {
  return {
    async list(configured) {
      return listing(configured, SERVICES);
    },

    async test(id, name) {
      const service = SERVICES.find((candidate) => candidate.id === id);
      if (!service?.ready) return { ok: false, message: `${service?.name ?? "This service"}: still no key.` };
      if (name && /missing/i.test(name)) return { ok: false, message: `${service.name} does not know this model.` };
      const model = name ? { service: id, modelId: name, name } : undefined;
      return { ok: true, message: `${name ?? service.name} answered in 0.1 seconds.`, ...(model && { model }) };
    },

    async stream(model, request, { signal, onText }) {
      signal.throwIfAborted();
      if (model.service !== "practice") throw new ModelError("Needs a key. See Models.");
      const text = reply(model.modelId, request);
      const rest = (words: number) => wordDelay > 0 ? pause(wordDelay * words * pace, undefined, { signal }) : undefined;
      const pace = request.system ? 1 : (WRITERS[model.modelId]?.pace ?? 1);
      await rest(10);
      if (FAILING.has(model.modelId) && !request.system) throw new ModelError("The practice service has a problem on its side. Try again later.");
      for (const piece of text.match(/\s*\S+\s*$|\s*\S+/g) ?? []) {
        onText?.(piece);
        await rest(1);
      }
      return text;
    },
  };
}
