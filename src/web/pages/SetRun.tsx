import type { LiveState, SetRunPage as SetRunPageData, TableRow } from "../../shared/views.ts";
import { call, useAction, useLive, useLoad } from "../api.ts";
import { LiveProgress } from "../parts/LiveProgress.tsx";
import { Problem } from "../parts/Problem.tsx";
import { go } from "../route.ts";
import { day } from "../words.ts";

type Result = NonNullable<SetRunPageData["result"]>;

/** One run of a whole set: the work while it runs, then the table. */
export function SetRunPage({ id }: { id: string }) {
  const { data, error, reload } = useLoad<SetRunPageData>(`/set-runs/${id}`);
  const { error: stopError, run } = useAction();
  const live = useLive(data?.live, (last?: LiveState) => {
    if (last?.phase === "stopped") go("sets");
    else if (last?.phase !== "failed") void reload();
  });
  const tell = (what: "stop" | "judge-now") => () => run(() => call("POST", `/live/${id}/${what}`));
  if (data?.result) return <SetResult result={data.result} />;
  if (error) return <Problem text={error} />;
  if (live?.phase === "failed") return <Problem text={live.error ?? ""} />;
  return (
    <>
      <Problem text={stopError} />
      {live && <LiveProgress state={live} onStop={tell("stop")} onJudgeNow={tell("judge-now")} />}
    </>
  );
}

const sameNumber = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** The rows that share the best average. */
function winnersOf(rows: TableRow[]): TableRow[] {
  const [first] = rows;
  if (!first || first.average === null) return [];
  return rows.filter((row) => row.scored === first.scored && row.average !== null && sameNumber(row.average, first.average!));
}

function headlineOf(winners: TableRow[]): string {
  if (winners.length === 0) return "No question was scored";
  const names = winners.map((row) => row.name);
  if (names.length === 1) return `${names[0]} had the best average`;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)} share the best average`;
}

function SetResult({ result }: { result: Result }) {
  const { rows, questions } = result;
  const winners = winnersOf(rows);
  const tops = questions.map((_, index) => Math.max(...rows.map((row) => row.scores[index] ?? 0)));
  const scored = Math.max(...rows.map((row) => row.scored));
  const swept = rows.some((row) => row.scores.every((score, index) => score === tops[index]));
  return (
    <>
      <p className="small crumb">
        <a className="link" href={result.setId ? `#/set/${result.setId}` : "#/sets"}>
          {result.setId ? result.name : "Sets"}
        </a>
      </p>
      <h1>{headlineOf(winners)}</h1>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Model</th>
              {questions.map((question, index) => (
                <th key={question.runId} title={question.title}>
                  {index + 1}
                </th>
              ))}
              <th>Average</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <td>{row.name}</td>
                {row.scores.map((score, index) => (
                  <td key={questions[index]!.runId} className={score !== null && score === tops[index] ? "top" : ""}>
                    {score === null ? "–" : score.toFixed(1)}
                  </td>
                ))}
                <td className={winners.includes(row) ? "top" : ""}>
                  {row.average === null ? "–" : row.average.toFixed(2)}
                  {row.scored > 0 && row.scored < scored && <span className="small soft"> ({row.scored} of {scored})</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="eyebrow">Questions</h2>
      {questions.map(({ title, runId, best }, index) => (
        <a className="item" key={runId} href={`#/run/${runId}`}>
          <b>
            {index + 1}. {title}
          </b>{" "}
          <span className="soft small">· {best ? `best: ${best.name}, ${best.score.toFixed(1)}` : "no scores"}</span>
        </a>
      ))}
      <p className="small soft gap">
        Judged by {result.judge} with the model names hidden · {day(result.createdAt)}.
        {!swept && winners.length > 0 && " No model won every question, so each score stays next to its question."}
      </p>
    </>
  );
}
