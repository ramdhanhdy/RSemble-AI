// Short descriptions of runs and sets for the lists, always worked out from the stored runs.
import { bestOf, tableRows } from "../shared/ranking.ts";
import type { QuestionSet, Run, SetRun } from "../shared/types.ts";
import type { HistoryEntry, RunSummary, SetRunPage, SetRunSummary, SetSummary } from "../shared/views.ts";
import type { Store } from "./store.ts";

function outcomeOf(run: Run): string {
  const answered = run.answers.filter((answer) => answer.text !== undefined);
  if (answered.length === 0) return "No model answered";
  if (run.judging.status === "failed") return "Judging failed";
  if (run.judging.status === "not-needed") return `Only ${answered[0]!.model.name} answered`;
  return "";
}

function runSummary(run: Run): RunSummary {
  return {
    kind: "run",
    id: run.id,
    question: run.question,
    createdAt: run.createdAt,
    models: run.answers.length,
    combined: run.combined !== undefined,
    best: bestOf(run),
    outcome: outcomeOf(run),
  };
}

const runsOf = (setRun: SetRun, store: Store) => setRun.questions.map((question) => store.runs.get(question.runId));

export function setRunSummary(setRun: SetRun, store: Store): SetRunSummary {
  const [top] = tableRows(setRun, runsOf(setRun, store));
  return {
    kind: "set",
    id: setRun.id,
    name: setRun.name,
    questions: setRun.questions.map((question) => question.question),
    createdAt: setRun.createdAt,
    models: setRun.models.length,
    judge: setRun.judge.name,
    best: top && top.average !== null ? { name: top.name, score: top.average } : null,
  };
}

export function setRunResult(setRun: SetRun, store: Store): NonNullable<SetRunPage["result"]> {
  const runs = runsOf(setRun, store);
  return {
    id: setRun.id,
    setId: store.sets.get(setRun.setId) ? setRun.setId : null,
    name: setRun.name,
    createdAt: setRun.createdAt,
    judge: setRun.judge.name,
    rows: tableRows(setRun, runs),
    questions: setRun.questions.map(({ title, runId }, index) => {
      const run = runs[index];
      return { title, runId, best: run ? bestOf(run) : null };
    }),
  };
}

export function pastRuns(setId: string, store: Store): SetRunSummary[] {
  return store.setRuns.newestFirst().filter((setRun) => setRun.setId === setId).map((setRun) => setRunSummary(setRun, store));
}

export function setSummary(set: QuestionSet, store: Store): SetSummary {
  return { id: set.id, name: set.name, questions: set.questions.length, last: pastRuns(set.id, store)[0] ?? null };
}

export function history(store: Store): HistoryEntry[] {
  // The questions of a set run appear as the one entry of that set run.
  const runs = store.runs.newestFirst().filter((run) => !run.setRunId).map(runSummary);
  const setRuns = store.setRuns.newestFirst().map((setRun) => setRunSummary(setRun, store));
  return [...runs, ...setRuns].toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
}
