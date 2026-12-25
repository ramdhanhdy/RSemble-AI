import { useCallback, useEffect, useRef, useState } from "react";
import type { LiveState } from "../shared/views.ts";

/** Calls the server. A refusal is thrown as an `Error` with the server's own words. */
export async function call<T = unknown>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: object): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  }).catch(() => {
    throw new Error("RSemble is not running. Start it again in the terminal, then reload this page.");
  });
  const result = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Something went wrong.");
  return result;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Loads one address when the page opens, and again on `reload`. */
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    try {
      setData(await call<T>("GET", path));
      setError("");
    } catch (problem) {
      setError(messageOf(problem));
    }
  }, [path]);
  // oxlint-disable-next-line react/set-state-in-effect -- the state is set when the answer arrives, not during the effect
  useEffect(() => void reload(), [reload]);
  return { data, setData, error, reload };
}

/** Runs one action at a time and keeps the reason when it fails. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

/** Follows work in progress. `onOver` is called with the last state, or without one when the work is already gone. */
export function useLive(initial: LiveState | undefined, onOver: (last?: LiveState) => void): LiveState | undefined {
  const [state, setState] = useState<LiveState>();
  const over = useRef(onOver);
  useEffect(() => {
    over.current = onOver;
  });
  const id = initial?.id;
  useEffect(() => {
    if (!id) return;
    const source = new EventSource(`/api/live/${id}`);
    source.addEventListener("message", (event) => {
      const next = JSON.parse(event.data as string) as LiveState;
      const saved = next.phase === "finished" || next.phase === "stopped";
      // Until the page has loaded what was saved, the state before it stays on screen.
      if (!saved) setState(next);
      if (!saved && next.phase !== "failed") return;
      source.close();
      over.current(next);
    });
    // The browser reconnects by itself. It gives up only when the server says the work is gone.
    source.addEventListener("error", () => {
      if (source.readyState === EventSource.CLOSED) over.current();
    });
    return () => {
      source.close();
      setState(undefined);
    };
  }, [id]);
  return initial && (state ?? initial);
}
