import { expect, test } from "vitest";
import { ModelError } from "../src/server/models/gateway.ts";
import { performRun } from "../src/server/run.ts";
import type { LiveState } from "../src/shared/views.ts";
import { JUDGE, judgeReply, scriptedGateway, use } from "./helpers.ts";

const kestrel = use("Kestrel Nine");
const osprey = use("Osprey Mini");
const heron = use("Heron Max");
const signal = new AbortController().signal;
const ask = { question: "Why?", notes: "Be brief.", judge: JUDGE };

test("a run records everything it used", async () => {
  const { gateway, sent } = scriptedGateway(
    { "Kestrel Nine": "one", "Osprey Mini": "two", "Heron Max": new ModelError("The key was not accepted.") },
    [judgeReply({ one: 3.7, two: 4.4 })],
  );
  const run = await performRun({ ...ask, models: [kestrel, osprey, heron] }, gateway, { signal });

  expect(run).toMatchObject({ question: "Why?", notes: "Be brief.", judge: JUDGE });
  expect(run.answers.map((answer) => answer.model)).toEqual([kestrel, osprey, heron]);
  expect(run.answers.map((answer) => answer.text)).toEqual(["one", "two", undefined]);
  expect(run.answers.map((answer) => answer.mark?.score)).toEqual([3.7, 4.4, undefined]);
  expect(run.answers.map((answer) => answer.mark?.reason)).toEqual(["Reason for one", "Reason for two", undefined]);
  expect(run.answers[2]!.error).toBe("The key was not accepted.");
  expect(run.judging).toEqual({ status: "done", agree: ["They agree on one thing."], differ: ["They differ on another."] });
  expect(Date.parse(run.createdAt)).toBeGreaterThan(0);
  for (const answer of run.answers) expect(answer.seconds).toBeGreaterThanOrEqual(0);
  // Answering models get the question alone.
  expect(sent.filter((item) => item.model !== JUDGE).map((item) => item.request)).toEqual(Array(3).fill({ prompt: "Why?" }));
});

test("one answer is not judged", async () => {
  const { gateway, judged } = scriptedGateway({ "Kestrel Nine": "one", "Osprey Mini": new ModelError("Down.") });
  const run = await performRun({ ...ask, models: [kestrel, osprey] }, gateway, { signal });
  expect(run.judging).toEqual({ status: "not-needed" });
  expect(judged).toHaveLength(0);
});

test("an empty answer counts as a failure", async () => {
  const { gateway } = scriptedGateway({ "Kestrel Nine": "one", "Osprey Mini": " \n" });
  const run = await performRun({ ...ask, models: [kestrel, osprey] }, gateway, { signal });
  expect(run.answers[1]).toMatchObject({ error: "It returned an empty answer." });
  expect(run.answers[1]!.text).toBeUndefined();
});

test("a failed judge leaves every answer in place without scores", async () => {
  const { gateway } = scriptedGateway({ "Kestrel Nine": "one", "Osprey Mini": "two" }, ["?", "?"]);
  const run = await performRun({ ...ask, models: [kestrel, osprey] }, gateway, { signal });
  expect(run.judging).toMatchObject({ status: "failed", reason: expect.stringContaining("neither reply") });
  expect(run.answers.map((answer) => [answer.text, answer.mark])).toEqual([["one", undefined], ["two", undefined]]);
});

test("progress moves from waiting to writing to done, then to judging", async () => {
  const { gateway } = scriptedGateway({ "Kestrel Nine": "one two  three", "Osprey Mini": new ModelError("Down.") }, []);
  const seen: string[] = [];
  const state: LiveState = { id: "x", phase: "answering", question: "", judge: "", models: [] };
  await performRun({ ...ask, models: [kestrel, osprey] }, gateway, {
    signal,
    progress: { state, changed: () => seen.push(state.models.map((m) => `${m.status} ${m.words}`).join(", ")) },
  });
  expect(seen[0]).toBe("waiting 0, waiting 0");
  expect(seen).toContain("writing 3, waiting 0");
  expect(seen.at(-1)).toBe("done 3, failed 0");
  expect(state.models[1]!.error).toBe("Down.");
});

test("stopping cancels every call and returns no run", async () => {
  const stop = new AbortController();
  const never = () => new Promise<string>((_resolve, reject) => stop.signal.addEventListener("abort", () => reject(stop.signal.reason)));
  const { gateway } = scriptedGateway({ "Kestrel Nine": "one", "Osprey Mini": never });
  const run = performRun({ ...ask, models: [kestrel, osprey] }, gateway, { signal: stop.signal });
  stop.abort();
  await expect(run).rejects.toThrow(/abort/i);
});
