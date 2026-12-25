import { expect, test } from "vitest";
import { ranked, tableRows } from "../src/shared/ranking.ts";
import type { Run, SetRun } from "../src/shared/types.ts";
import { withNames } from "../src/web/words.ts";
import { JUDGE, use } from "./helpers.ts";

const models = [use("Kestrel"), use("Osprey"), use("Heron")];

/** A run with one score per model; null means the model did not answer. */
const runWith = (...scores: (number | null)[]): Run => ({
  id: "r",
  createdAt: "2026-01-01T00:00:00.000Z",
  seconds: 1,
  question: "Why?",
  notes: "",
  judge: JUDGE,
  judging: { status: "done", agree: [], differ: [] },
  answers: scores.map((score, index) => ({
    model: models[index]!,
    seconds: 1,
    ...(score === null ? { error: "Down." } : { text: "x", mark: { label: "BCA"[index]!, score, reason: "r", good: "g", missed: "m" } }),
  })),
});
const setRun = { models } as SetRun;

test("answers are ranked by score, and those without one are left out", () => {
  expect(ranked(runWith(3, null, 4.5)).map((answer) => answer.model.name)).toEqual(["Heron", "Kestrel"]);
});

test("a model that missed a question does not lead with the average of the rest", () => {
  const rows = tableRows(setRun, [runWith(4, 5, 3), runWith(4, null, 3.5)]);
  expect(rows.map((row) => [row.name, row.average, row.scored])).toEqual([["Kestrel", 4, 2], ["Heron", 3.25, 2], ["Osprey", 5, 1]]);
  expect(rows[2]!.scores).toEqual([5, null]);
});

test("labels in the judge's words are shown as model names", () => {
  expect(withNames("Clearer than Answer A, unlike Answer D.", runWith(3, 4, 5))).toBe("Clearer than Heron, unlike Answer D.");
});
