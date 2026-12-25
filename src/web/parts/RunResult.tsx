import { ranked } from "../../shared/ranking.ts";
import { modelKey, type Run, type RunAnswer } from "../../shared/types.ts";
import { call, useAction } from "../api.ts";
import { go } from "../route.ts";
import { count, day, longTime, withNames } from "../words.ts";
import { AnswerDetails } from "./AnswerDetails.tsx";
import { AnswerText } from "./AnswerText.tsx";
import { CopyButton } from "./CopyButton.tsx";
import { Problem } from "./Problem.tsx";
import { RankedResult } from "./RankedResult.tsx";
import { Standings } from "./Standings.tsx";

export interface ResultProps {
  run: Run;
  combining: boolean;
  /** True when the run finished while this page was open, so the standings play their opening. */
  fresh: boolean;
  onStart: (work: "judge" | "combine") => void;
  onStop: () => void;
}

function Points({ title, points, run }: { title: string; points: string[]; run: Run }) {
  if (points.length === 0) return null;
  return (
    <>
      <b>{title}</b>
      <ul className="plain">
        {points.map((point) => (
          <li key={point}>{withNames(point, run)}</li>
        ))}
      </ul>
    </>
  );
}

function AcrossAnswers({ run }: { run: Run }) {
  if (run.judging.status !== "done") return null;
  const { agree, differ } = run.judging;
  if (agree.length + differ.length === 0) return null;
  return (
    <>
      <h2 className="eyebrow">Across the answers</h2>
      <div className="card">
        <Points title="They agree" points={agree} run={run} />
        <Points title="They differ" points={differ} run={run} />
      </div>
    </>
  );
}

function NotJudged({ run, reason, onJudge }: { run: Run; reason: string; onJudge: () => void }) {
  return (
    <>
      <div className="card">
        <span className="tag warn">Judging failed</span>
        <h2>The answers have no scores</h2>
        <p className="gap">{reason}</p>
        <div className="row gap-large">
          <button type="button" className="btn main" onClick={onJudge}>
            Judge again
          </button>
          <span className="small soft">Uses the judge chosen on the Models page.</span>
        </div>
      </div>
      <h2 className="eyebrow">Answers</h2>
      {run.answers.map((answer) => answer.text !== undefined && <AnswerDetails key={modelKey(answer.model)} answer={answer} run={run} />)}
    </>
  );
}

function OnlyAnswer({ answer }: { answer: RunAnswer }) {
  return (
    <div className="card">
      <span className="tag">Only answer</span>
      <h2>{answer.model.name}</h2>
      <p className="small soft">Only one model answered, so there is nothing to compare.</p>
      <AnswerText text={answer.text!} />
      <div className="row gap-large">
        <CopyButton text={answer.text!} />
      </div>
    </div>
  );
}

function NoAnswer({ run }: { run: Run }) {
  const { busy, error, run: act } = useAction();
  const askAgain = () =>
    act(async () => {
      const models = run.answers.map((answer) => modelKey(answer.model));
      const { id } = await call<{ id: string }>("POST", "/runs", { question: run.question, notes: run.notes, models });
      go(`run/${id}`);
    });
  return (
    <div className="card">
      <h2>No model answered</h2>
      <div className="row gap-large">
        <button type="button" className="btn main" disabled={busy} onClick={askAgain}>
          Ask again
        </button>
      </div>
      <Problem text={error} />
    </div>
  );
}

export function RunResult(props: ResultProps) {
  const { run, onStart } = props;
  const { judging } = run;
  const answered = run.answers.filter((answer) => answer.text !== undefined);
  const failed = run.answers.filter((answer) => answer.error !== undefined);
  const stopped = run.answers.filter((answer) => answer.stopped).map((answer) => answer.model.name);
  const judged = judging.status === "done" && `Judged by ${run.judge.name} with the model names hidden`;
  const facts = [judged, day(run.createdAt), longTime(run.seconds), stopped.length > 0 && `Stopped early: ${stopped.join(", ")}`];
  return (
    <>
      {run.setRunId && (
        <p className="small crumb">
          <a className="link" href={`#/set-run/${run.setRunId}`}>
            All questions of this set
          </a>
        </p>
      )}
      <p className={`question wide ${run.setRunId ? "" : "crumb"}`}>{run.question}</p>
      {ranked(run).length > 0 && <Standings answers={ranked(run)} fresh={props.fresh} />}
      {ranked(run).length > 0 && <RankedResult {...props} />}
      {judging.status === "failed" && <NotJudged run={run} reason={judging.reason} onJudge={() => onStart("judge")} />}
      {judging.status === "not-needed" && (answered[0] ? <OnlyAnswer answer={answered[0]} /> : <NoAnswer run={run} />)}
      {failed.length > 0 && <h2 className="eyebrow">{count(failed.length, "model")} did not answer</h2>}
      {failed.map(({ model, error }) => (
        <div className="card" key={modelKey(model)}>
          <b>{model.name}</b>
          <p className="small warn">{error}</p>
        </div>
      ))}
      <AcrossAnswers run={run} />
      <p className="facts soft">{facts.filter(Boolean).join(" · ")}</p>
    </>
  );
}
