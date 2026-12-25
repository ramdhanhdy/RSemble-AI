import type { Run, RunAnswer } from "../../shared/types.ts";
import { withNames } from "../words.ts";
import { AnswerText } from "./AnswerText.tsx";

/** One answer that opens to show its full text and what the judge said about it. */
export function AnswerDetails({ answer, run }: { answer: RunAnswer; run: Run }) {
  const { model, text, mark } = answer;
  return (
    <details className="card">
      <summary>
        <b>{model.name}</b>
        {mark && <span className="score">{mark.score.toFixed(1)}</span>}
      </summary>
      <AnswerText text={text!} />
      {mark && (
        <div className="why small">
          <p>
            <b>Good:</b> {withNames(mark.good || mark.reason, run)}
          </p>
          {mark.missed && (
            <p className="soft">
              <b>Missed:</b> {withNames(mark.missed, run)}
            </p>
          )}
        </div>
      )}
    </details>
  );
}
