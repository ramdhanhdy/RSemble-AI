import type { HistoryEntry } from "../../shared/views.ts";
import { count, cut, dayOrToday } from "../words.ts";

export function HistoryItem({ entry }: { entry: HistoryEntry }) {
  const { best } = entry;
  const facts =
    entry.kind === "run"
      ? [best ? `Best: ${best.name}, ${best.score.toFixed(1)}` : entry.outcome, count(entry.models, "model"), entry.combined && "combined"]
      : [
          count(entry.questions.length, "question"),
          best ? `best average: ${best.name}, ${best.score.toFixed(2)}` : "no scores",
          count(entry.models, "model"),
        ];
  return (
    <a className="item" href={entry.kind === "run" ? `#/run/${entry.id}` : `#/set-run/${entry.id}`}>
      <b>{entry.kind === "run" ? cut(entry.question, 92) : `Set: ${entry.name}`}</b>
      <br />
      <span className="soft small">{[...facts, dayOrToday(entry.createdAt)].filter(Boolean).join(" · ")}</span>
    </a>
  );
}
