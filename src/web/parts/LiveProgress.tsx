import type { LiveModel, LiveState } from "../../shared/views.ts";
import { count, cut, shortTime } from "../words.ts";

function statusOf(model: LiveModel): string {
  if (model.status === "waiting") return "Waiting";
  if (model.status === "writing") return `Writing · ${count(model.words, "word")}`;
  if (model.status === "failed") return `Failed · ${model.error}`;
  if (model.status === "stopped") return "Stopped early";
  return `Done · ${shortTime(model.seconds ?? 0)}`;
}

/** The length of an answer is not known before it ends, so the bar slows down as it fills. */
const filled = ({ status, words }: LiveModel) => (status === "done" ? 100 : status === "writing" ? 95 * (1 - Math.exp(-words / 200)) : 0);

function ModelRow({ model, masked }: { model: LiveModel; masked: boolean }) {
  return (
    <div className={`card lane ${masked ? "masked" : ""}`} data-status={model.status} data-testid="progress-row">
      <div className="row">
        <b>{model.name}</b>
        <span className={`small push ${model.status === "failed" ? "warn" : "soft"}`}>{statusOf(model)}</span>
      </div>
      <div className="bar">
        <i style={{ width: `${filled(model)}%` }} />
      </div>
    </div>
  );
}

/** Work in progress: one row per model, then the judge. */
export function LiveProgress({ state, onStop, onJudgeNow }: { state: LiveState; onStop: () => void; onJudgeNow: () => void }) {
  const done = state.models.filter((model) => model.status === "done").length;
  const working = state.models.some(({ status }) => status === "waiting" || status === "writing");
  const judging = `${state.judge} is judging, names hidden`;
  const isJudging = state.phase === "judging";
  const answering = state.set ? `Question ${state.set.number} of ${state.set.total}` : `Getting ${state.models.length} answers`;
  return (
    <>
      <h1 aria-live="polite">{isJudging && !state.set ? judging : answering}</h1>
      <p className="question soft wide">{cut(state.question, 150)}</p>
      {state.models.map((model) => (
        <ModelRow key={model.name} model={model} masked={isJudging} />
      ))}
      {isJudging && state.set && (
        <p className="gap-large" aria-live="polite">
          {judging}
        </p>
      )}
      <div className="row gap-large">
        {state.phase === "answering" && done >= 2 && working && (
          <button type="button" className="btn main" onClick={onJudgeNow}>
            Judge the {done} answers now
          </button>
        )}
        <button type="button" className="btn" onClick={onStop}>
          Stop
        </button>
      </div>
    </>
  );
}
