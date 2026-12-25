// One question, start to finish: every model answers at the same time, then the judge scores the answers.
import { randomUUID } from "node:crypto";
import type { ModelUse, Run, RunAnswer } from "../shared/types.ts";
import type { LiveModel, LiveState } from "../shared/views.ts";
import { judgeAnswers } from "./judging/judge.ts";
import { combineRequest } from "./judging/request.ts";
import type { ModelGateway } from "./models/gateway.ts";

export interface RunRequest {
  question: string;
  notes: string;
  models: ModelUse[];
  judge: ModelUse;
}

export interface Progress {
  state: LiveState;
  /** Tells whoever is watching that the state is different now. */
  changed(): void;
  /** While models are answering: cancels those still working, so the judge can start. */
  judgeNow?: () => void;
}

export interface Work {
  signal: AbortSignal;
  progress?: Progress;
}

const secondsSince = (start: number) => Math.round((performance.now() - start) / 100) / 10;
const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Counts words as pieces of text arrive, including words split between two pieces. */
function wordCounter() {
  let count = 0;
  let insideWord = false;
  return (piece: string): number => {
    count += piece.match(/\S+/g)?.length ?? 0;
    if (insideWord && /^\S/.test(piece)) count--;
    if (piece) insideWord = /\S$/.test(piece);
    return count;
  };
}

type Outcome = { text: string } | { error: string } | { stopped: true };

async function answerOne(model: ModelUse, question: string, gateway: ModelGateway, live: LiveModel, work: Work, early: AbortSignal): Promise<RunAnswer> {
  const start = performance.now();
  const count = wordCounter();
  const finish = (result: Outcome): RunAnswer => {
    const seconds = secondsSince(start);
    const status = "text" in result ? "done" : "error" in result ? "failed" : "stopped";
    Object.assign(live, { seconds, status }, "error" in result ? result : {});
    work.progress?.changed();
    return { model, seconds, ...result };
  };
  try {
    const text = await gateway.stream(model, { prompt: question }, {
      signal: AbortSignal.any([work.signal, early]),
      onText(piece) {
        live.words = count(piece);
        if (live.words > 0) live.status = "writing";
        work.progress?.changed();
      },
    });
    return finish(text.trim() ? { text } : { error: "It returned an empty answer." });
  } catch (error) {
    work.signal.throwIfAborted();
    return finish(early.aborted ? { stopped: true } : { error: reasonOf(error) });
  }
}

/** Scores the answers of a run in place. With fewer than two answers there is nothing to compare. */
export async function judgeRun(run: Run, gateway: ModelGateway, { signal, progress }: Work): Promise<void> {
  const answered = run.answers.filter((answer) => answer.text !== undefined);
  if (answered.length < 2) {
    run.judging = { status: "not-needed" };
    return;
  }
  if (progress) {
    progress.state.phase = "judging";
    progress.changed();
  }
  try {
    const { marks, agree, differ } = await judgeAnswers({
      gateway,
      signal,
      judge: run.judge,
      question: run.question,
      notes: run.notes,
      answers: answered.map((answer) => answer.text!),
    });
    for (const [index, answer] of answered.entries()) answer.mark = marks[index]!;
    run.judging = { status: "done", agree, differ };
  } catch (error) {
    signal.throwIfAborted();
    run.judging = { status: "failed", reason: reasonOf(error) };
  }
}

export async function performRun(request: RunRequest, gateway: ModelGateway, work: Work): Promise<Run> {
  const { question, notes, models, judge } = request;
  const start = performance.now();
  const createdAt = new Date().toISOString();
  const live = models.map(({ name }): LiveModel => ({ name, status: "waiting", words: 0 }));
  const early = new AbortController();
  if (work.progress) {
    const { state } = work.progress;
    Object.assign(state, { phase: "answering", question, models: live });
    // The judge needs two answers to compare.
    work.progress.judgeNow = () => {
      if (state.phase === "answering" && live.filter(({ status }) => status === "done").length >= 2) early.abort();
    };
    work.progress.changed();
  }
  const answers = await Promise.all(models.map((model, index) => answerOne(model, question, gateway, live[index]!, work, early.signal)));
  const run: Run = {
    id: randomUUID(),
    createdAt,
    seconds: 0,
    question,
    notes,
    answers,
    judge,
    judging: { status: "not-needed" },
  };
  await judgeRun(run, gateway, work);
  run.seconds = secondsSince(start);
  return run;
}

/** Asks the judge model for one answer made from all of them. A failure is recorded in the run. */
export async function combineRun(run: Run, gateway: ModelGateway, { signal }: Work): Promise<void> {
  const texts = run.answers.flatMap((answer) => answer.text ?? []);
  try {
    const text = await gateway.stream(run.judge, combineRequest(run.question, run.notes, texts), { signal });
    if (!text.trim()) throw new Error("It returned an empty answer.");
    run.combined = { text, by: run.judge };
    delete run.combineError;
  } catch (error) {
    signal.throwIfAborted();
    run.combineError = reasonOf(error);
  }
}
