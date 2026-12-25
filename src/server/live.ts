// Work in progress: what is running now, who is watching, and how to stop it.
import type { LiveState } from "../shared/views.ts";
import type { Work } from "./run.ts";
import { UserError } from "./user-error.ts";

interface Job {
  state: LiveState;
  controller: AbortController;
  watchers: Set<() => void>;
}

export const isOver = ({ phase }: LiveState) => phase === "finished" || phase === "stopped" || phase === "failed";

export class LiveWork {
  readonly #jobs = new Map<string, Job>();

  /** Starts the work and returns at once. The work saves its own result before it ends. */
  start(state: LiveState, work: (tools: Required<Work>) => Promise<void>): void {
    if (this.#jobs.has(state.id)) throw new UserError("This is already being worked on.");
    const job: Job = { state, controller: new AbortController(), watchers: new Set() };
    this.#jobs.set(state.id, job);
    const changed = () => {
      for (const wake of job.watchers) wake();
    };
    const finish = (end: Partial<LiveState>) => {
      Object.assign(state, end);
      this.#jobs.delete(state.id);
      changed();
    };
    work({ signal: job.controller.signal, progress: { state, changed } }).then(
      () => finish({ phase: "finished" }),
      (error: unknown) => {
        if (job.controller.signal.aborted) return finish({ phase: "stopped" });
        console.error("A run ended unexpectedly.", error);
        finish({ phase: "failed", error: "RSemble ran into a problem and could not finish. Nothing was saved." });
      },
    );
  }

  state(id: string): LiveState | undefined {
    return this.#jobs.get(id)?.state;
  }

  stop(id: string): void {
    this.#jobs.get(id)?.controller.abort();
  }

  /** Calls `wake` on every change until the returned function is called. */
  watch(id: string, wake: () => void): () => void {
    const watchers = this.#jobs.get(id)?.watchers;
    watchers?.add(wake);
    return () => watchers?.delete(wake);
  }
}
