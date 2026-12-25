import { useState } from "react";
import type { JudgeChoice } from "../../shared/types.ts";
import type { ModelView, SettingsView } from "../../shared/views.ts";
import { call, useAction, useLoad } from "../api.ts";
import { AddModel } from "../parts/AddModel.tsx";
import { Connections } from "../parts/Connections.tsx";
import { EffortSelect } from "../parts/EffortSelect.tsx";
import { Problem } from "../parts/Problem.tsx";

export function ModelsPage() {
  const { data, setData, error, reload } = useLoad<SettingsView>("/settings");
  const action = useAction();
  const [adding, setAdding] = useState(false);
  if (!data) return <Problem text={error} />;

  // The change shows at once. If the server refuses it, the page goes back to what is stored.
  const change = (path: string, body: object, shown: Partial<SettingsView>) => {
    setData({ ...data, ...shown });
    void action.run(() =>
      call<SettingsView>("PUT", path, body).then(setData, async (problem: unknown) => {
        await reload();
        throw problem;
      }),
    );
  };
  const changeModel = (key: string, body: Partial<ModelView>) =>
    change("/models", { key, ...body }, { models: data.models.map((model) => (model.key === key ? { ...model, ...body } : model)) });

  const remove = (key: string) => action.run(async () => setData(await call<SettingsView>("DELETE", "/models", { key })));

  return (
    <>
      <h1>Models</h1>
      <h2 className="eyebrow">Answering models</h2>
      <div className="card">
        {data.models.map((model) => (
          <ModelRow key={model.key} model={model} onChange={(body) => changeModel(model.key, body)} onRemove={() => remove(model.key)} />
        ))}
      </div>
      <div className="row gap">
        <button type="button" className="btn" aria-expanded={adding} onClick={() => setAdding(!adding)}>
          Add a model
        </button>
      </div>
      {adding && (
        <AddModel
          services={data.services}
          onAdded={(settings) => {
            setData(settings);
            setAdding(false);
          }}
        />
      )}
      <Problem text={action.error} />
      <h2 className="eyebrow">Judge</h2>
      <JudgeCard settings={data} onChange={(judge) => change("/judge", judge, { judge })} />
      <h2 className="eyebrow">Connections</h2>
      <Connections services={data.services} onTested={reload} />
    </>
  );
}

function ModelRow({ model, onChange, onRemove }: { model: ModelView; onChange: (change: Partial<ModelView>) => void; onRemove: () => void }) {
  return (
    <div className="mrow">
      <input
        type="checkbox"
        className="switch"
        checked={model.on && model.ready}
        disabled={!model.ready}
        aria-label={`${model.name} answers by default`}
        onChange={(event) => onChange({ on: event.target.checked })}
      />
      <div className="who">
        <b>{model.name}</b>
        <br />
        <span className={`small ${model.ready ? "soft" : "warn"}`}>{model.ready ? `via ${model.serviceName}` : model.needs}</span>
      </div>
      <EffortSelect label={`${model.name} effort`} value={model.effort} onChange={(effort) => onChange({ effort })} />
      <button type="button" className="link small" aria-label={`Remove ${model.name}`} onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}

function JudgeCard({ settings, onChange }: { settings: SettingsView; onChange: (judge: JudgeChoice) => void }) {
  const { models, judge } = settings;
  const current = models.find((model) => model.key === judge.key);
  let note = { text: "The judge scores every answer without seeing which model wrote it. It also writes the combined answer.", warn: false };
  if (current && !current.ready) {
    note = { text: `${current.name} cannot judge yet. ${current.needs}. See Connections below.`, warn: true };
  } else if (current?.on) {
    note = { text: `${current.name} is also answering, so it would score its own answer. Pick a judge that is not answering.`, warn: true };
  }
  return (
    <div className="card">
      <div className="row">
        <select aria-label="Judge model" value={judge.key} onChange={(event) => onChange({ ...judge, key: event.target.value })}>
          {models
            .filter((model) => model.ready || model === current)
            .map((model) => (
              <option key={model.key} value={model.key}>
                {model.name}
              </option>
            ))}
        </select>
        <EffortSelect label="Judge effort" value={judge.effort} onChange={(effort) => onChange({ ...judge, effort })} />
      </div>
      <p className={`small gap ${note.warn ? "warn" : "soft"}`}>{note.text}</p>
    </div>
  );
}
