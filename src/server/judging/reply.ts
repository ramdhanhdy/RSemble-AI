// Reads the judge's reply. Anything incomplete is refused rather than repaired.
import type { Mark } from "../../shared/types.ts";

export interface ParsedReply {
  marks: Map<string, Mark>;
  agree: string[];
  differ: string[];
}

/** The message says what was wrong, in words both the judge and the user can read. */
export class UnusableReply extends Error {}

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields => typeof value === "object" && value !== null && !Array.isArray(value);
const words = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(words).filter(Boolean) : []);

/** Finds the JSON object in the reply, which may sit in a code block or between sentences. */
function findObject(reply: string): Fields & { answers: unknown[] } {
  const end = reply.lastIndexOf("}") + 1;
  for (let start = reply.indexOf("{"); start !== -1 && start < end; start = reply.indexOf("{", start + 1)) {
    try {
      const value: unknown = JSON.parse(reply.slice(start, end));
      if (isFields(value) && Array.isArray(value.answers)) return { ...value, answers: value.answers };
    } catch {
      // Not the start of the object. Try the next brace.
    }
  }
  throw new UnusableReply("it was not valid JSON with a list of answers.");
}

function readMark(entry: Fields, label: string): Mark {
  const { score } = entry;
  if (typeof score !== "number" || score < 1 || score > 5) {
    throw new UnusableReply(`Answer ${label} has no score from 1.0 to 5.0.`);
  }
  const reason = words(entry.reason);
  if (!reason) throw new UnusableReply(`Answer ${label} has no reason for its score.`);
  return { label, score, reason, good: words(entry.good), missed: words(entry.missed) };
}

export function parseReply(reply: string, labels: string[]): ParsedReply {
  const { answers, agree, differ } = findObject(reply);
  const marks = new Map<string, Mark>();
  for (const entry of answers.filter(isFields)) {
    const label = words(entry.label).replace(/^answer\s+/i, "").toUpperCase();
    if (!labels.includes(label)) throw new UnusableReply(`Answer ${label || "without a label"} does not exist.`);
    if (marks.has(label)) throw new UnusableReply(`Answer ${label} appears more than once.`);
    marks.set(label, readMark(entry, label));
  }
  const missing = labels.find((label) => !marks.has(label));
  if (missing) throw new UnusableReply(`Answer ${missing} is missing.`);
  return { marks, agree: list(agree), differ: list(differ) };
}
