import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type { RunPage } from "../../shared/views.ts";
import { isOver } from "../live.ts";
import { history } from "../summaries.ts";
import { startCombine, startJudgeAgain, startRun, type Tools } from "../work.ts";
import { found, readBody, text } from "./body.ts";

/** Updates are sent at most this often. */
const UPDATE_PAUSE = 100;

export function runRoutes(tools: Tools): Hono {
  const { store, live } = tools;
  const routes = new Hono();
  const savedRun = (id: string) => found(store.runs.get(id), "This run");

  routes.get("/history", (c) => c.json(history(store)));

  routes.post("/runs", async (c) => {
    const { question, notes, models } = await readBody(c);
    const wanted = Array.isArray(models) ? models.map(text) : [];
    return c.json({ id: await startRun(tools, text(question), text(notes), wanted) });
  });

  routes.get("/runs/:id", (c) => {
    const id = c.req.param("id");
    const state = live.state(id);
    const page: RunPage = state ? { live: state } : {};
    // A run in progress has no saved record yet, unless it is being judged again or combined.
    if (!state || store.runs.get(id)) page.run = savedRun(id);
    return c.json(page);
  });

  routes.post("/runs/:id/judge", (c) => {
    startJudgeAgain(tools, savedRun(c.req.param("id")));
    return c.json({});
  });

  routes.post("/runs/:id/combine", (c) => {
    startCombine(tools, savedRun(c.req.param("id")));
    return c.json({});
  });

  routes.post("/live/:id/stop", (c) => {
    live.stop(c.req.param("id"));
    return c.json({});
  });

  routes.post("/live/:id/judge-now", (c) => {
    live.judgeNow(c.req.param("id"));
    return c.json({});
  });

  routes.get("/live/:id", (c) => {
    const id = c.req.param("id");
    const state = found(live.state(id), "This run");
    return streamSSE(c, async (stream) => {
      let wake = () => {};
      let changed = Promise.resolve();
      const expectChange = () => {
        changed = new Promise((resolve) => {
          wake = resolve;
        });
      };
      const unwatch = live.watch(id, () => wake());
      stream.onAbort(() => {
        unwatch();
        wake();
      });
      /* oxlint-disable no-await-in-loop */
      while (!stream.aborted) {
        expectChange();
        await stream.writeSSE({ data: JSON.stringify(state) });
        if (isOver(state)) break;
        await changed;
        if (!isOver(state)) await stream.sleep(UPDATE_PAUSE);
      }
      /* oxlint-enable no-await-in-loop */
      unwatch();
    });
  });

  return routes;
}
