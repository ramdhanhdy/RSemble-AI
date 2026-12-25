import type { Run, RunAnswer, SetRun } from "./types.ts";
import type { Best, TableRow } from "./views.ts";

export type ScoredAnswer = RunAnswer & Required<Pick<RunAnswer, "text" | "mark">>;

/** The scored answers, best first. Equal scores keep the order of the models. */
export function ranked(run: Run): ScoredAnswer[] {
  return run.answers.filter((answer): answer is ScoredAnswer => answer.mark !== undefined).toSorted((a, b) => b.mark.score - a.mark.score);
}

export function bestOf(run: Run): Best | null {
  const [best] = ranked(run);
  return best ? { name: best.model.name, score: best.mark.score } : null;
}

/** One row per model. Models scored on every judged question come first, then by average. */
export function tableRows(setRun: SetRun, runs: (Run | undefined)[]): TableRow[] {
  return setRun.models
    .map((model, index): TableRow => {
      const scores = runs.map((run) => run?.answers[index]?.mark?.score ?? null);
      const given = scores.filter((score) => score !== null);
      const average = given.length > 0 ? given.reduce((sum, score) => sum + score, 0) / given.length : null;
      return { name: model.name, scores, average, scored: given.length };
    })
    .toSorted((a, b) => b.scored - a.scored || (b.average ?? 0) - (a.average ?? 0));
}
