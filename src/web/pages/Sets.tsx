import type { SetSummary } from "../../shared/views.ts";
import { useLoad } from "../api.ts";
import { Problem } from "../parts/Problem.tsx";
import { count, day } from "../words.ts";

function factsOf({ questions, last }: SetSummary): string {
  const facts = [count(questions, "question"), last ? `last run ${day(last.createdAt)}` : "not run yet"];
  if (last?.best) facts.push(`best average: ${last.best.name}, ${last.best.score.toFixed(2)}`);
  return facts.join(" · ");
}

export function SetsPage() {
  const { data, error } = useLoad<SetSummary[]>("/sets");
  return (
    <>
      <h1>Sets</h1>
      <p className="soft">A set is a list of questions you ask together, to see which model does best on your kind of work.</p>
      <Problem text={error} />
      {data?.map((set) => (
        <a key={set.id} className="item" href={`#/set/${set.id}`}>
          <b>{set.name}</b>
          <br />
          <span className="soft small">{factsOf(set)}</span>
        </a>
      ))}
      <div className="row gap-large">
        <a className="btn" href="#/set/new">
          New set
        </a>
      </div>
    </>
  );
}
