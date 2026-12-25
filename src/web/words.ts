// How dates, times and counts are written.
import type { Run } from "../shared/types.ts";

export const cut = (text: string, length: number) => (text.length > length ? `${text.slice(0, length).trimEnd()}…` : text);

export const count = (number: number, one: string) => `${number} ${one}${number === 1 ? "" : "s"}`;

export function day(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const year = date.getFullYear() === now.getFullYear() ? {} : ({ year: "numeric" } as const);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...year });
}

export function dayOrToday(iso: string, now = new Date()): string {
  return new Date(iso).toDateString() === now.toDateString() ? "Today" : day(iso, now);
}

export const shortTime = (seconds: number) => `${seconds < 10 ? seconds : Math.round(seconds)} s`;

export function longTime(seconds: number): string {
  if (seconds < 120) return count(Math.max(1, Math.round(seconds)), "second");
  return `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
}

/** The judge knows the answers only by label. If it mentions one, show which model that was. */
export function withNames(text: string, run: Run): string {
  return text.replace(/\bAnswer ([A-Z]{1,2})\b/g, (whole, label) => run.answers.find((answer) => answer.mark?.label === label)?.model.name ?? whole);
}
