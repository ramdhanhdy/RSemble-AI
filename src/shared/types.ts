// The records the app stores. A finished run or set run holds its own copy of everything it used.

export type Effort = "default" | "low" | "medium" | "high";

/** One model with the effort it is asked to use. */
export interface ModelUse {
  service: string;
  modelId: string;
  name: string;
  effort: Effort;
}

export interface AnsweringModel extends ModelUse {
  /** Answers by default. */
  on: boolean;
}

export interface JudgeChoice {
  /** The `modelKey` of one of the models in the settings. */
  key: string;
  effort: Effort;
}

export interface Settings {
  models: AnsweringModel[];
  judge: JudgeChoice;
}

/** What the judge said about one answer, exactly as it said it. */
export interface Mark {
  label: string;
  score: number;
  reason: string;
  good: string;
  missed: string;
}

export interface RunAnswer {
  model: ModelUse;
  seconds: number;
  text?: string;
  error?: string;
  /** Present when "Judge now" cancelled the model before it finished. */
  stopped?: true;
  mark?: Mark;
}

export type Judging =
  | { status: "done"; agree: string[]; differ: string[] }
  | { status: "failed"; reason: string }
  | { status: "not-needed" };

export interface Run {
  id: string;
  createdAt: string;
  seconds: number;
  question: string;
  notes: string;
  answers: RunAnswer[];
  judge: ModelUse;
  judging: Judging;
  combined?: { text: string; by: ModelUse };
  combineError?: string;
  /** Present when the run is one question of a set run. */
  setRunId?: string;
}

export interface SetQuestion {
  id: string;
  title: string;
  question: string;
}

export interface QuestionSet {
  id: string;
  name: string;
  createdAt: string;
  questions: SetQuestion[];
}

export interface SetRun {
  id: string;
  setId: string;
  name: string;
  createdAt: string;
  seconds: number;
  models: ModelUse[];
  judge: ModelUse;
  questions: { title: string; question: string; runId: string }[];
}

export function modelKey(model: { service: string; modelId: string }): string {
  return `${model.service}:${model.modelId}`;
}
