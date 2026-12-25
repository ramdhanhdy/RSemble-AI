import { useState } from "react";
import type { QuestionSet, SetQuestion } from "../../shared/types.ts";
import type { SetPage as SetPageData, SettingsView } from "../../shared/views.ts";
import { call, useAction, useLoad } from "../api.ts";
import { Problem } from "../parts/Problem.tsx";
import { NameForm, QuestionForm } from "../parts/SetForms.tsx";
import { go } from "../route.ts";
import { count, day } from "../words.ts";

const SetsLink = () => (
  <p className="small crumb">
    <a className="link" href="#/sets">
      Sets
    </a>
  </p>
);

export function SetPage({ id }: { id: string }) {
  return id === "new" ? <NewSet /> : <SavedSet id={id} />;
}

function NewSet() {
  const { error, run } = useAction();
  const create = (name: string) =>
    run(async () => {
      const set = await call<QuestionSet>("POST", "/sets", { name, questions: [] });
      go(`set/${set.id}`);
    });
  return (
    <>
      <SetsLink />
      <h1>New set</h1>
      <NameForm name="" onSave={create} onCancel={() => go("sets")} />
      <Problem text={error} />
    </>
  );
}

function SavedSet({ id }: { id: string }) {
  const { data, setData, error } = useLoad<SetPageData>(`/sets/${id}`);
  const settings = useLoad<SettingsView>("/settings");
  const action = useAction();
  /** What is being edited: a question's id, "new" for a new question, or "name". */
  const [editing, setEditing] = useState("");
  if (!data) return <Problem text={error} />;

  const { set, runs } = data;
  const ready = settings.data?.models.filter((model) => model.on && model.ready).length ?? 0;
  const close = () => setEditing("");
  const save = (change: Partial<QuestionSet>) =>
    action.run(async () => {
      setData({ runs, set: await call<QuestionSet>("PUT", `/sets/${id}`, { ...set, ...change }) });
      close();
    });
  const saveQuestion = (changed: SetQuestion) => save({ questions: set.questions.map((item) => (item.id === changed.id ? changed : item)) });
  const removeQuestion = ({ id: removed, title }: SetQuestion) => {
    if (confirm(`Delete the question “${title}”?`)) void save({ questions: set.questions.filter((item) => item.id !== removed) });
  };
  const removeSet = () => {
    if (!confirm(`Delete the set “${set.name}”? Its past results stay in History.`)) return;
    void action.run(async () => {
      await call("DELETE", `/sets/${id}`);
      go("sets");
    });
  };
  const start = () =>
    action.run(async () => {
      const started = await call<{ id: string }>("POST", `/sets/${id}/run`);
      go(`set-run/${started.id}`);
    });

  return (
    <>
      <SetsLink />
      {editing === "name" ? (
        <NameForm name={set.name} onSave={(name) => save({ name })} onCancel={close} onDelete={removeSet} />
      ) : (
        <div className="row">
          <h1>{set.name}</h1>
          <button type="button" className="link small push" onClick={() => setEditing("name")}>
            Edit name
          </button>
        </div>
      )}
      {set.questions.map((item, index) =>
        editing === item.id ? (
          <QuestionForm key={item.id} question={item} onSave={saveQuestion} onCancel={close} onDelete={() => removeQuestion(item)} />
        ) : (
          <div className="card" key={item.id}>
            <div className="row">
              <b>
                {index + 1}. {item.title}
              </b>
              <button type="button" className="link small push" aria-label={`Edit ${item.title}`} onClick={() => setEditing(item.id)}>
                Edit
              </button>
            </div>
            <p className="soft">{item.question}</p>
          </div>
        ),
      )}
      {editing === "new" && (
        <QuestionForm
          question={{ id: "", title: "", question: "" }}
          onSave={(question) => save({ questions: [...set.questions, question] })}
          onCancel={close}
        />
      )}
      <div className="row gap-large">
        <button type="button" className="btn main" disabled={action.busy || ready < 2 || set.questions.length === 0} onClick={start}>
          Run this set with {ready} models
        </button>
        <button type="button" className="btn" onClick={() => setEditing("new")}>
          Add a question
        </button>
      </div>
      <Problem text={action.error} />
      {settings.data && ready < 2 && <p className="small warn gap">Switch on at least two models on the Models page.</p>}
      {runs.length > 0 && <h2 className="eyebrow">Past runs of this set</h2>}
      {runs.map((run) => (
        <a className="item" key={run.id} href={`#/set-run/${run.id}`}>
          <b>{day(run.createdAt)}</b>{" "}
          <span className="soft small">
            · {count(run.models, "model")} · judged by {run.judge}
          </span>
        </a>
      ))}
    </>
  );
}
