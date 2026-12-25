// What the server sends to the browser, beyond the stored records themselves.

import type { AnsweringModel, JudgeChoice, QuestionSet, Run } from "./types.ts";

export interface ServiceStatus {
  id: string;
  name: string;
  ready: boolean;
  /** Says whether the service is ready, or exactly what to do. */
  status: string;
}

export interface ModelView extends AnsweringModel {
  key: string;
  serviceName: string;
  ready: boolean;
  /** What is missing when the model is not ready, such as "Needs a Gemini key". */
  needs: string;
}

export interface SettingsView {
  practice: boolean;
  models: ModelView[];
  judge: JudgeChoice;
  services: ServiceStatus[];
}

export interface LiveModel {
  name: string;
  status: "waiting" | "writing" | "done" | "failed" | "stopped";
  words: number;
  seconds?: number;
  error?: string;
}

/** The state of work in progress, sent again whenever it changes. */
export interface LiveState {
  id: string;
  phase: "answering" | "judging" | "combining" | "finished" | "stopped" | "failed";
  question: string;
  judge: string;
  models: LiveModel[];
  set?: { name: string; number: number; total: number };
  error?: string;
}

export interface Best {
  name: string;
  score: number;
}

export interface RunSummary {
  kind: "run";
  id: string;
  question: string;
  createdAt: string;
  models: number;
  combined: boolean;
  best: Best | null;
  /** Shown instead of the best answer when there is none. */
  outcome: string;
}

export interface SetRunSummary {
  kind: "set";
  id: string;
  name: string;
  questions: string[];
  createdAt: string;
  models: number;
  judge: string;
  best: Best | null;
}

export type HistoryEntry = RunSummary | SetRunSummary;

export interface RunPage {
  run?: Run;
  live?: LiveState;
}

export interface SetSummary {
  id: string;
  name: string;
  questions: number;
  last: SetRunSummary | null;
}

export interface SetPage {
  set: QuestionSet;
  runs: SetRunSummary[];
}

export interface TableRow {
  name: string;
  /** One entry per question; null when that question has no score for the model. */
  scores: (number | null)[];
  average: number | null;
  scored: number;
}

export interface SetRunPage {
  live?: LiveState;
  result?: {
    id: string;
    setId: string | null;
    name: string;
    createdAt: string;
    judge: string;
    rows: TableRow[];
    questions: { title: string; runId: string; best: Best | null }[];
  };
}
