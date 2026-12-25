import { afterEach, expect, test, vi } from "vitest";
import type { ModelGateway } from "../src/server/models/gateway.ts";
import { createPracticeGateway } from "../src/server/models/practice.ts";
import type { Run } from "../src/shared/types.ts";
import type { LiveState } from "../src/shared/views.ts";
import { startApp, THREE } from "./app-helpers.ts";

let app: ReturnType<typeof startApp>;
afterEach(() => app.close());

/** Practice models, except that the named ones never finish answering by themselves. */
function withStuck(...stuck: string[]): ModelGateway {
  const practice = createPracticeGateway(0);
  return {
    ...practice,
    stream: (model, request, options) =>
      stuck.includes(model.modelId) && !request.system
        ? new Promise((_, reject) => options.signal.addEventListener("abort", () => reject(options.signal.reason)))
        : practice.stream(model, request, options),
  };
}

async function startWith(gateway: ModelGateway, done: number) {
  app = startApp(gateway);
  const { id } = (await app.call("POST", "/api/runs", { question: "Why?", notes: "", models: [...THREE, "practice:maple"] })).body;
  const live = async (): Promise<LiveState> => (await app.call("GET", `/api/runs/${id}`)).body.live;
  await vi.waitFor(async () => expect((await live()).models.filter((model) => model.status === "done")).toHaveLength(done));
  return { id: id as string, live };
}

test("Judge now cancels the models still working and judges the answers that are in", async () => {
  const { id } = await startWith(withStuck("maple"), 3);
  expect((await app.call("POST", `/api/live/${id}/judge-now`)).status).toBe(200);
  const states = await app.follow(id);
  expect(states.at(-1)!.phase).toBe("finished");

  const run: Run = (await app.call("GET", `/api/runs/${id}`)).body.run;
  expect(run.judging.status).toBe("done");
  const maple = run.answers.find((answer) => answer.model.modelId === "maple")!;
  expect(maple).toMatchObject({ stopped: true });
  expect(maple.error).toBeUndefined();
  expect(maple.text).toBeUndefined();
  expect(run.answers.filter((answer) => answer.mark)).toHaveLength(3);
});

test("Judge now does nothing while fewer than two answers are in", async () => {
  const { id, live } = await startWith(withStuck("birch", "cedar", "maple"), 1);
  await app.call("POST", `/api/live/${id}/judge-now`);
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(await live()).toMatchObject({ phase: "answering" });
  expect((await live()).models.map((model) => model.status)).not.toContain("stopped");
  await app.call("POST", `/api/live/${id}/stop`);
  await app.follow(id);
});
