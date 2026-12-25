import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "vitest";
import { createApp } from "../src/server/app.ts";
import type { ModelGateway } from "../src/server/models/gateway.ts";
import { practiceDefaults } from "../src/server/models/defaults.ts";
import { createPracticeGateway } from "../src/server/models/practice.ts";
import type { LiveState } from "../src/shared/views.ts";
import type { Settings } from "../src/shared/types.ts";

export function startApp(gateway: ModelGateway = createPracticeGateway(0), defaults: Settings = practiceDefaults()) {
  const folder = mkdtempSync(join(tmpdir(), "rsemble-"));
  const open = () => createApp({ gateway, defaults, dataFolder: folder, practice: true });
  let app = open();

  async function call(method: string, path: string, body?: unknown) {
    const response = await app.request(`http://127.0.0.1${path}`, {
      method,
      headers: { host: "127.0.0.1", "content-type": "application/json" },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: (await response.json()) as any };
  }

  /** Follows live updates to the end and returns every state that was sent. */
  async function follow(id: string): Promise<LiveState[]> {
    const response = await app.request(`http://127.0.0.1/api/live/${id}`, { headers: { host: "127.0.0.1" } });
    if (response.status === 404) return [];
    const text = await response.text();
    return [...text.matchAll(/^data: (.*)$/gm)].map(([, data]) => JSON.parse(data!) as LiveState);
  }

  async function ask(question: string, models: string[], notes = "") {
    const started = await call("POST", "/api/runs", { question, notes, models });
    expect(started.status).toBe(200);
    await follow(started.body.id);
    return (await call("GET", `/api/runs/${started.body.id}`)).body.run;
  }

  return {
    folder,
    call,
    follow,
    ask,
    restart() {
      app = open();
    },
    close: () => rmSync(folder, { recursive: true, force: true }),
  };
}

export const THREE = ["practice:alder", "practice:birch", "practice:cedar"];
