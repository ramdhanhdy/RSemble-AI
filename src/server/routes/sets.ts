import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import type { QuestionSet, SetQuestion } from "../../shared/types.ts";
import type { SetPage, SetRunPage } from "../../shared/views.ts";
import { pastRuns, setRunResult, setSummary } from "../summaries.ts";
import { UserError } from "../user-error.ts";
import { startSetRun, type Tools } from "../work.ts";
import { type Body, found, readBody, text } from "./body.ts";

function readSet({ name, questions }: Body): Pick<QuestionSet, "name" | "questions"> {
  if (!text(name)) throw new UserError("Give the set a name.");
  const list = (Array.isArray(questions) ? questions : []).map((item: Partial<SetQuestion> | null): SetQuestion => {
    const question = { id: text(item?.id) || randomUUID(), title: text(item?.title), question: text(item?.question) };
    if (!question.title || !question.question) throw new UserError("Every question needs a short title and a text.");
    return question;
  });
  return { name: text(name), questions: list };
}

export function setRoutes(tools: Tools): Hono {
  const { store, live } = tools;
  const routes = new Hono();
  const savedSet = (id: string) => found(store.sets.get(id), "This set");

  routes.get("/sets", (c) => c.json(store.sets.newestFirst().map((set) => setSummary(set, store))));

  routes.post("/sets", async (c) => {
    const set: QuestionSet = { id: randomUUID(), createdAt: new Date().toISOString(), ...readSet(await readBody(c)) };
    store.sets.save(set);
    return c.json(set);
  });

  routes.get("/sets/:id", (c) => {
    const set = savedSet(c.req.param("id"));
    const page: SetPage = { set, runs: pastRuns(set.id, store) };
    return c.json(page);
  });

  routes.put("/sets/:id", async (c) => {
    const { id, createdAt } = savedSet(c.req.param("id"));
    const set: QuestionSet = { id, createdAt, ...readSet(await readBody(c)) };
    store.sets.save(set);
    return c.json(set);
  });

  routes.delete("/sets/:id", (c) => {
    store.sets.remove(c.req.param("id"));
    return c.json({});
  });

  routes.post("/sets/:id/run", async (c) => c.json({ id: await startSetRun(tools, savedSet(c.req.param("id"))) }));

  routes.get("/set-runs/:id", (c) => {
    const id = c.req.param("id");
    const state = live.state(id);
    const page: SetRunPage = state ? { live: state } : { result: setRunResult(found(store.setRuns.get(id), "This result"), store) };
    return c.json(page);
  });

  return routes;
}
