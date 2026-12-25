// Starts the work the app can do. Each kind saves its result only when it was not stopped.
import { randomUUID } from "node:crypto";
import { type ModelUse, modelKey, type QuestionSet, type Run, type SetRun } from "../shared/types.ts";
import type { LiveState } from "../shared/views.ts";
import type { LiveWork } from "./live.ts";
import type { ModelGateway } from "./models/gateway.ts";
import { combineRun, judgeRun, performRun } from "./run.ts";
import type { Store } from "./store.ts";
import { UserError } from "./user-error.ts";

export interface Tools {
  store: Store;
  gateway: ModelGateway;
  live: LiveWork;
}

const useOf = ({ service, modelId, name, effort }: ModelUse): ModelUse => ({ service, modelId, name, effort });

function currentJudge(store: Store): ModelUse {
  const { models, judge } = store.settings;
  const model = models.find((candidate) => modelKey(candidate) === judge.key);
  if (!model) throw new UserError("Choose a judge on the Models page first.");
  return { ...useOf(model), effort: judge.effort };
}

/** The wanted models that can answer now. Without a wish, those that answer by default. */
async function answeringModels({ store, gateway }: Tools, wanted?: string[]): Promise<ModelUse[]> {
  const { models } = await gateway.list(store.settings.models);
  const chosen = models.filter((model) => model.ready && (wanted ? wanted.includes(model.key) : model.on));
  if (chosen.length < 2) throw new UserError("Pick at least two models to compare.");
  return chosen.map(useOf);
}

const newState = (id: string, question: string, judge: ModelUse, more: Partial<LiveState> = {}): LiveState => ({
  id,
  phase: "answering",
  question,
  judge: judge.name,
  models: [],
  ...more,
});

export async function startRun(tools: Tools, question: string, notes: string, wanted: string[]): Promise<string> {
  if (!question.trim()) throw new UserError("Type a question first.");
  const models = await answeringModels(tools, wanted);
  const judge = currentJudge(tools.store);
  const id = randomUUID();
  tools.live.start(newState(id, question, judge), async (work) => {
    const run = await performRun({ question: question.trim(), notes: notes.trim(), models, judge }, tools.gateway, work);
    work.signal.throwIfAborted();
    tools.store.runs.save({ ...run, id });
  });
  return id;
}

export async function startSetRun(tools: Tools, set: QuestionSet): Promise<string> {
  const { store, gateway, live } = tools;
  if (set.questions.length === 0) throw new UserError("Add a question first.");
  const models = await answeringModels(tools);
  const judge = currentJudge(store);
  const id = randomUUID();
  const { name } = set;
  const questions = set.questions.map(({ title, question }) => ({ title, question }));
  const total = questions.length;

  live.start(newState(id, questions[0]!.question, judge, { set: { name, number: 1, total } }), async (work) => {
    const start = performance.now();
    const createdAt = new Date().toISOString();
    const runs: Run[] = [];
    for (const [index, { question }] of questions.entries()) {
      work.progress.state.set = { name, number: index + 1, total };
      // One question after another, so the services are not flooded.
      // oxlint-disable-next-line no-await-in-loop
      runs.push(await performRun({ question, notes: "", models, judge }, gateway, work));
    }
    work.signal.throwIfAborted();
    for (const run of runs) store.runs.save({ ...run, setRunId: id });
    const seconds = Math.round((performance.now() - start) / 1000);
    const record: SetRun = {
      id,
      setId: set.id,
      name,
      createdAt,
      seconds,
      models,
      judge,
      questions: questions.map((question, index) => ({ ...question, runId: runs[index]!.id })),
    };
    store.setRuns.save(record);
  });
  return id;
}

export function startJudgeAgain({ store, gateway, live }: Tools, saved: Run): void {
  if (saved.judging.status !== "failed") throw new UserError("This run is already judged.");
  const run = structuredClone(saved);
  run.judge = currentJudge(store);
  live.start(newState(run.id, run.question, run.judge, { phase: "judging" }), async (work) => {
    const start = performance.now();
    await judgeRun(run, gateway, work);
    work.signal.throwIfAborted();
    run.seconds += Math.round((performance.now() - start) / 100) / 10;
    store.runs.save(run);
  });
}

export function startCombine({ store, gateway, live }: Tools, saved: Run): void {
  if (saved.judging.status !== "done") throw new UserError("Only a judged run can be combined.");
  if (saved.combined) throw new UserError("This run already has a combined answer.");
  const run = structuredClone(saved);
  live.start(newState(run.id, run.question, run.judge, { phase: "combining" }), async (work) => {
    await combineRun(run, gateway, work);
    work.signal.throwIfAborted();
    store.runs.save(run);
  });
}
