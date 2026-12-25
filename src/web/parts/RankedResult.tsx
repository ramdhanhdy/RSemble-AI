import { useState } from "react";
import { ranked, type ScoredAnswer } from "../../shared/ranking.ts";
import { modelKey } from "../../shared/types.ts";
import { withNames } from "../words.ts";
import { AnswerDetails } from "./AnswerDetails.tsx";
import { AnswerText } from "./AnswerText.tsx";
import { CopyButton } from "./CopyButton.tsx";
import { Problem } from "./Problem.tsx";
import type { ResultProps } from "./RunResult.tsx";

/** The best answer, or the combined one, with all others in score order below. */
export function RankedResult({ run, combining, onStart, onStop }: ResultProps) {
  const [showBest, setShowBest] = useState(false);
  const answers = ranked(run);
  const { combined } = run;
  const best = answers[0]!;
  const onTop = combined && !showBest ? combined : undefined;
  const below = onTop ? answers : answers.slice(1);

  return (
    <>
      <h2 className="eyebrow">{onTop ? "Combined" : "Winner"}</h2>
      {onTop ? (
        <div className="card best">
          <span className="tag">Combined answer</span>
          <h2>
            Written by {onTop.by.name} from {answers.length} answers
          </h2>
          <AnswerText text={onTop.text} />
          <div className="row gap-large">
            <CopyButton key="combined" text={onTop.text} />
            <button type="button" className="btn" onClick={() => setShowBest(true)}>
              Back to the best answer
            </button>
          </div>
        </div>
      ) : (
        <BestAnswer best={best} note={(text) => withNames(text, run)}>
          {combining ? (
            <>
              <button type="button" className="btn" disabled>
                Writing one answer…
              </button>
              <button type="button" className="link" onClick={onStop}>
                Stop
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => (combined ? setShowBest(false) : onStart("combine"))}>
              {combined ? "Show the combined answer" : `Combine all ${answers.length} into one`}
            </button>
          )}
        </BestAnswer>
      )}
      {!combining && <Problem text={run.combineError ? `Combining failed. ${run.combineError}` : ""} />}
      <h2 className="eyebrow">{onTop ? "The answers it used" : "Other answers"}</h2>
      {below.map((answer) => (
        <AnswerDetails key={modelKey(answer.model)} answer={answer} run={run} />
      ))}
    </>
  );
}

function BestAnswer({ best, note, children }: { best: ScoredAnswer; note: (text: string) => string; children: React.ReactNode }) {
  const { model, mark, text } = best;
  return (
    <div className="card best">
      <div className="row">
        <div>
          <span className="tag">Best answer</span>
          <h2>{model.name}</h2>
        </div>
        <span className="score push">
          {mark.score.toFixed(1)} <small>of 5</small>
        </span>
      </div>
      <AnswerText text={text} />
      <div className="why small">
        <p>
          <b>Why it won:</b> {note(mark.reason)}
        </p>
        {mark.missed && (
          <p className="soft">
            <b>What it missed:</b> {note(mark.missed)}
          </p>
        )}
      </div>
      <div className="row gap-large">
        <CopyButton key="best" text={text} />
        {children}
      </div>
    </div>
  );
}
