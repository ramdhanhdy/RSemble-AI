import { useState } from "react";
import type { HistoryEntry, ModelView, SettingsView } from "../../shared/views.ts";
import { call, useAction, useLoad } from "../api.ts";
import { HistoryItem } from "../parts/HistoryItem.tsx";
import { Problem } from "../parts/Problem.tsx";
import { go } from "../route.ts";

const SAMPLE =
  "Our overall cancellation rate fell from 9.5% to 8.1% this year. Monthly customers went from 12% to 14%, and yearly customers from 2.5% to 3%. Yearly customers grew from 30% to 55% of the total. Are we getting better at keeping customers?";
const TOO_FEW = "Pick at least two models to compare.";

/** Kept while the app is open, so a look at another page does not lose what was typed. */
let draft = { question: "", notes: "" };

export function AskPage() {
  const settings = useLoad<SettingsView>("/settings");
  const history = useLoad<HistoryEntry[]>("/history");
  const recent = history.data?.filter((entry) => entry.kind === "run").slice(0, 3) ?? [];
  return (
    <>
      <h1 className="hero">
        What do you want <em>answered?</em>
      </h1>
      <Problem text={settings.error} />
      {settings.data && <AskForm settings={settings.data} />}
      {recent.length > 0 && <h2 className="eyebrow">Recent</h2>}
      {recent.map((entry) => (
        <HistoryItem key={entry.id} entry={entry} />
      ))}
    </>
  );
}

function AskForm({ settings }: { settings: SettingsView }) {
  const [text, setText] = useState(draft);
  const [picked, setPicked] = useState(() => new Set(settings.models.filter((model) => model.on && model.ready).map((model) => model.key)));
  const [open, setOpen] = useState({ pick: false, notes: draft.notes !== "" });
  const { busy, error, run } = useAction();

  const models = settings.models.filter((model) => picked.has(model.key));
  const judge = settings.models.find((model) => model.key === settings.judge.key);
  const tooFew = models.length < 2;

  const type = (change: Partial<typeof draft>) => {
    draft = { ...draft, ...change };
    setText(draft);
  };
  const toggle = ({ key }: ModelView) => {
    const next = new Set(picked);
    if (!next.delete(key)) next.add(key);
    setPicked(next);
  };
  const ask = () =>
    run(async () => {
      const { id } = await call<{ id: string }>("POST", "/runs", { ...text, models: [...picked] });
      draft = { question: "", notes: "" };
      go(`run/${id}`);
    });

  return (
    <>
      <div className="card ask">
        <textarea
          aria-label="Your question"
          placeholder="Type or paste your question"
          value={text.question}
          onChange={(event) => type({ question: event.target.value })}
        />
        <div className="row">
          <button type="button" className="link" onClick={() => type({ question: SAMPLE })}>
            Use the sample question
          </button>
          <button type="button" className="btn main push" disabled={busy || tooFew || !text.question.trim()} onClick={ask}>
            Ask {models.length} models
          </button>
        </div>
      </div>
      <Problem text={error} />
      <p className="small soft gap">
        {models.length > 0 ? models.map((model) => model.name).join(", ") : "No models"} · judged by {judge?.name}{" "}
        <button type="button" className="link small" aria-expanded={open.pick} onClick={() => setOpen({ ...open, pick: !open.pick })}>
          Change
        </button>{" "}
        <button type="button" className="link small" aria-expanded={open.notes} onClick={() => setOpen({ ...open, notes: !open.notes })}>
          Add judging notes
        </button>
      </p>
      {tooFew && !open.pick && <p className="small warn">{TOO_FEW} Press Change, or connect a service on the Models page.</p>}
      {judge && !judge.ready && <p className="small warn">{judge.name} cannot judge yet. {judge.needs}. See Models.</p>}
      {open.pick && (
        <div className="card">
          <h2>Who answers this question</h2>
          <div className="row gap">
            {settings.models.map((model) => (
              <button
                key={model.key}
                type="button"
                className="chip"
                aria-pressed={picked.has(model.key)}
                disabled={!model.ready}
                title={model.ready ? undefined : `${model.needs}. See Models.`}
                onClick={() => toggle(model)}
              >
                {model.name}
              </button>
            ))}
          </div>
          <p className={`small gap ${tooFew ? "warn" : "soft"}`}>
            {tooFew ? TOO_FEW : "This choice applies to this question. Your defaults are on the Models page."}
          </p>
        </div>
      )}
      {open.notes && (
        <div className="card">
          <h2>Judging notes</h2>
          <p className="small soft">Tell the judge what matters for this question. Leave empty for general judgement.</p>
          <textarea
            className="gap"
            aria-label="Judging notes"
            placeholder="Prefer answers that show the calculation."
            value={text.notes}
            onChange={(event) => type({ notes: event.target.value })}
          />
        </div>
      )}
    </>
  );
}
