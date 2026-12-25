import { readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createPracticeGateway } from "../src/server/models/practice.ts";
import type { HistoryEntry, SetRunPage } from "../src/shared/views.ts";
import type { Run } from "../src/shared/types.ts";
import { startApp, THREE } from "./app-helpers.ts";

let app: ReturnType<typeof startApp>;
beforeEach(() => {
  app = startApp();
});
afterEach(() => app.close());

test("a finished run is kept across a restart and listed in history", async () => {
  const run: Run = await app.ask("What now?", THREE, "Be brief.");
  expect(run.judging.status).toBe("done");
  expect(run.notes).toBe("Be brief.");
  app.restart();
  expect((await app.call("GET", `/api/runs/${run.id}`)).body.run).toEqual(run);
  const [entry]: HistoryEntry[] = (await app.call("GET", "/api/history")).body;
  const best = run.answers.toSorted((a, b) => b.mark!.score - a.mark!.score)[0]!;
  expect(entry).toMatchObject({ kind: "run", question: "What now?", models: 3, best: { name: best.model.name, score: best.mark!.score } });
});

test("asking needs a question and at least two ready models", async () => {
  const ask = (question: string, models: string[]) => app.call("POST", "/api/runs", { question, notes: "", models });
  expect(await ask("  ", THREE)).toEqual({ status: 400, body: { error: "Type a question first." } });
  expect(await ask("Why?", ["practice:alder"])).toEqual({ status: 400, body: { error: "Pick at least two models to compare." } });
  // A model whose service has no key does not count.
  expect((await ask("Why?", ["practice:alder", "locked:holly"])).status).toBe(400);
});

test("a stopped run is not saved", async () => {
  app.close();
  app = startApp(createPracticeGateway(20));
  const { id } = (await app.call("POST", "/api/runs", { question: "Why?", notes: "", models: THREE })).body;
  const followed = app.follow(id);
  expect((await app.call("POST", `/api/live/${id}/stop`)).status).toBe(200);
  expect((await followed).at(-1)!.phase).toBe("stopped");
  expect((await app.call("GET", `/api/runs/${id}`)).status).toBe(404);
  expect((await app.call("GET", "/api/history")).body).toEqual([]);
});

test("after judging fails, Judge again uses the judge chosen now", async () => {
  await app.call("PUT", "/api/judge", { key: "practice:broken-judge", effort: "low" });
  const run: Run = await app.ask("Why?", THREE);
  expect(run.judging.status).toBe("failed");
  const [entry]: HistoryEntry[] = (await app.call("GET", "/api/history")).body;
  expect(entry).toMatchObject({ best: null, outcome: "Judging failed" });

  await app.call("PUT", "/api/judge", { key: "practice:judge", effort: "low" });
  expect((await app.call("POST", `/api/runs/${run.id}/judge`)).status).toBe(200);
  await app.follow(run.id);
  const judged: Run = (await app.call("GET", `/api/runs/${run.id}`)).body.run;
  expect(judged.judging.status).toBe("done");
  expect(judged.judge.name).toBe("Practice Judge");
  expect(judged.answers.map((answer) => answer.text)).toEqual(run.answers.map((answer) => answer.text));
});

test("combining keeps one combined answer in the run", async () => {
  const run: Run = await app.ask("Why?", THREE);
  await app.call("POST", `/api/runs/${run.id}/combine`);
  await app.follow(run.id);
  const combined: Run = (await app.call("GET", `/api/runs/${run.id}`)).body.run;
  expect(combined.combined).toMatchObject({ by: { name: "Practice Judge" }, text: expect.stringContaining("practice answer combined") });
  expect((await app.call("POST", `/api/runs/${run.id}/combine`)).status).toBe(400);
  expect((await app.call("GET", "/api/history")).body[0].combined).toBe(true);
});

test("a set runs question by question and gives one table", async () => {
  const questions = [
    { title: "First", question: "What is one?" },
    { title: "Second", question: "What is two?" },
  ];
  const set = (await app.call("POST", "/api/sets", { name: "Numbers", questions })).body;
  const { id } = (await app.call("POST", `/api/sets/${set.id}/run`)).body;
  const states = await app.follow(id);
  expect(new Set(states.map((state) => state.set!.number))).toEqual(new Set([1, 2]));
  expect(states[0]!.set).toMatchObject({ name: "Numbers", total: 2 });

  // Editing the set later does not change what was run.
  await app.call("PUT", `/api/sets/${set.id}`, { name: "Letters", questions: [] });
  const { result }: SetRunPage = (await app.call("GET", `/api/set-runs/${id}`)).body;
  expect(result!.name).toBe("Numbers");
  expect(result!.questions.map((question) => question.title)).toEqual(["First", "Second"]);
  expect(result!.rows).toHaveLength(4);
  const averages = result!.rows.map((row) => row.average!);
  expect(averages).toEqual(averages.toSorted((a, b) => b - a));
  for (const row of result!.rows) expect(row.average).toBeCloseTo((row.scores[0]! + row.scores[1]!) / 2);

  const first: Run = (await app.call("GET", `/api/runs/${result!.questions[0]!.runId}`)).body.run;
  expect(first.question).toBe("What is one?");
  const history: HistoryEntry[] = (await app.call("GET", "/api/history")).body;
  expect(history).toHaveLength(1);
  expect(history[0]).toMatchObject({ kind: "set", name: "Numbers", models: 4 });

  // Past results outlive the set itself.
  await app.call("DELETE", `/api/sets/${set.id}`);
  expect((await app.call("GET", `/api/set-runs/${id}`)).body.result.setId).toBeNull();
});

test("a stopped set run saves nothing", async () => {
  app.close();
  app = startApp(createPracticeGateway(5));
  const set = (await app.call("POST", "/api/sets", { name: "Two", questions: [{ title: "A", question: "A?" }, { title: "B", question: "B?" }] })).body;
  const { id } = (await app.call("POST", `/api/sets/${set.id}/run`)).body;
  let number = 1;
  while (number === 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
    number = (await app.call("GET", `/api/set-runs/${id}`)).body.live.set.number;
  }
  await app.call("POST", `/api/live/${id}/stop`);
  await app.follow(id);
  expect((await app.call("GET", "/api/history")).body).toEqual([]);
  expect(readdirSync(join(app.folder)).filter((name) => /runs/.test(name))).toEqual([]);
});

test("a set needs a name, and its questions need text", async () => {
  expect((await app.call("POST", "/api/sets", { name: " ", questions: [] })).body.error).toBe("Give the set a name.");
  expect((await app.call("POST", "/api/sets", { name: "A", questions: [{ title: "", question: "Why?" }] })).body.error).toBe(
    "Every question needs a short title and a text.",
  );
  const set = (await app.call("POST", "/api/sets", { name: "Empty", questions: [] })).body;
  expect((await app.call("POST", `/api/sets/${set.id}/run`)).body.error).toBe("Add a question first.");
});

test("a model can be added only after its test passed", async () => {
  const add = { service: "practice", modelId: "New One", name: "New One" };
  expect((await app.call("POST", "/api/models", add)).body.error).toBe("Test the model before adding it.");
  expect((await app.call("POST", "/api/test", { service: "practice", name: "missing" })).body.ok).toBe(false);
  expect((await app.call("POST", "/api/test", { service: "practice", name: "New One" })).body.ok).toBe(true);
  const settings = (await app.call("POST", "/api/models", add)).body;
  expect(settings.models.at(-1)).toMatchObject({ name: "New One", on: false, effort: "default", ready: true });
  expect((await app.call("POST", "/api/models", add)).body.error).toBe("New One is already in the list.");
  app.restart();
  expect((await app.call("GET", "/api/settings")).body.models.at(-1).name).toBe("New One");
});

test("a model can be removed, except the judge", async () => {
  const remove = (key: string) => app.call("DELETE", "/api/models", { key });
  const run: Run = await app.ask("Why?", THREE);
  const settings = (await remove("practice:alder")).body;
  expect(settings.models.map((model: { key: string }) => model.key)).not.toContain("practice:alder");
  app.restart();
  expect((await app.call("GET", "/api/settings")).body.models).toHaveLength(settings.models.length);
  // A past run keeps the models it used.
  expect((await app.call("GET", `/api/runs/${run.id}`)).body.run).toEqual(run);

  expect(await remove("practice:judge")).toEqual({ status: 400, body: { error: "Practice Judge is the judge. Choose another judge before removing it." } });
  expect((await remove("practice:nobody")).status).toBe(404);
});

test("testing a name that is already in the list finds that model", async () => {
  const tested = (await app.call("POST", "/api/test", { service: "practice", name: " practice ALDER " })).body;
  expect(tested.model).toMatchObject({ service: "practice", modelId: "alder" });
  expect((await app.call("POST", "/api/models", tested.model)).body.error).toBe("Practice Alder is already in the list.");
});
