import type { LiveState, RunPage as RunPageData } from "../../shared/views.ts";
import { useState } from "react";
import { call, useAction, useLive, useLoad } from "../api.ts";
import { LiveProgress } from "../parts/LiveProgress.tsx";
import { Problem } from "../parts/Problem.tsx";
import { RunResult } from "../parts/RunResult.tsx";
import { go } from "../route.ts";

/** One question: the work while it runs, then the result. */
export function RunPage({ id }: { id: string }) {
  const { data, error, reload } = useLoad<RunPageData>(`/runs/${id}`);
  const { error: actionError, run: act } = useAction();
  const [fresh, setFresh] = useState(false);
  const live = useLive(data?.live, (last?: LiveState) => {
    setFresh(last?.phase === "finished" && !data?.run);
    // A new run that was stopped leaves nothing to show.
    if (last?.phase === "stopped" && !data?.run) go("ask");
    else if (last?.phase !== "failed") void reload();
  });

  const tell = (what: "stop" | "judge-now") => () => act(() => call("POST", `/live/${id}/${what}`));
  const stop = tell("stop");
  const start = (work: "judge" | "combine") =>
    act(async () => {
      await call("POST", `/runs/${id}/${work}`);
      await reload();
    });

  if (error && !data?.run) return <Problem text={error} />;
  if (live?.phase === "failed") return <Problem text={live.error ?? ""} />;
  if (live && live.phase !== "combining") return <LiveProgress state={live} onStop={stop} onJudgeNow={tell("judge-now")} />;
  return (
    <>
      <Problem text={actionError} />
      {data?.run && <RunResult run={data.run} combining={live?.phase === "combining"} fresh={fresh} onStart={start} onStop={stop} />}
    </>
  );
}
