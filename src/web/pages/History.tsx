import { useState } from "react";
import type { HistoryEntry } from "../../shared/views.ts";
import { useLoad } from "../api.ts";
import { HistoryItem } from "../parts/HistoryItem.tsx";
import { Problem } from "../parts/Problem.tsx";

/** True when every word typed appears somewhere in the question. A set matches by its name and its questions. */
function matches(entry: HistoryEntry, search: string): boolean {
  const text = (entry.kind === "run" ? entry.question : [entry.name, ...entry.questions].join(" ")).toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

export function HistoryPage() {
  const { data, error } = useLoad<HistoryEntry[]>("/history");
  const [search, setSearch] = useState("");
  const shown = data?.filter((entry) => matches(entry, search)) ?? [];
  return (
    <>
      <h1>History</h1>
      <input
        type="text"
        placeholder="Search your questions"
        aria-label="Search your questions"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <Problem text={error} />
      {shown.map((entry) => (
        <HistoryItem key={entry.id} entry={entry} />
      ))}
      {data && shown.length === 0 && (
        <p className="soft gap-large">{data.length === 0 ? "Nothing here yet. Your questions appear once they are answered." : `No question matches “${search}”.`}</p>
      )}
    </>
  );
}
