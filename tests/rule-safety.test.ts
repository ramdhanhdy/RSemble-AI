import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, get } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { getRequestListener } from "@hono/node-server";
import { afterEach, expect, test, vi } from "vitest";
import { createApp } from "../src/server/app.ts";
import { listen } from "../src/server/listen.ts";
import { practiceDefaults } from "../src/server/models/defaults.ts";
import { createPracticeGateway } from "../src/server/models/practice.ts";
import { createRealGateway } from "../src/server/models/real.ts";
import { startApp } from "./app-helpers.ts";
import { startStandIn } from "./stand-in.ts";

afterEach(() => vi.restoreAllMocks());

const KEY = "umans-key-that-must-never-leak";
const TOKEN = "chatgpt-token-that-must-never-leak";

test("no key or token reaches the browser, a stored run or the log, even when a service repeats it", async () => {
  const logged: unknown[] = [];
  for (const level of ["log", "info", "warn", "error"] as const) vi.spyOn(console, level).mockImplementation((...args) => logged.push(args));
  const standIn = await startStandIn(({ body }) =>
    body.model === "bad" ? { status: 400, body: JSON.stringify({ error: { message: `Key ${KEY} and ${TOKEN} are wrong` } }) } : { pieces: ["Fine."] },
  );
  const secrets = join(tmpdir(), `rsemble-keys-${process.pid}`);
  writeFileSync(secrets, `UMANS_API_KEY=${KEY}\n`);
  const models = ["one", "two", "bad"].map((modelId) => ({ service: "umans", modelId, name: modelId, effort: "default" as const, on: true }));
  const signInFolder = `${secrets}-data`;
  const gateway = createRealGateway({ envFile: secrets, dataFolder: signInFolder, addresses: { umans: standIn.address } });
  const { createChatGptStore } = await import("../src/server/models/chatgpt-store.ts");
  await createChatGptStore(signInFolder).modify("openai", async () => ({ type: "oauth", access: TOKEN, refresh: `${TOKEN}-2`, expires: Date.now() + 9e8 }));
  const app = startApp(gateway, { models, judge: { key: "umans:bad", effort: "default" } });

  const run = await app.ask("Why?", ["umans:one", "umans:two", "umans:bad"]);
  expect(run.answers[2].error).toContain("[hidden]");
  expect(run.judging).toMatchObject({ status: "failed", reason: expect.stringContaining("[hidden]") });

  const seen = [JSON.stringify(run), JSON.stringify(logged)];
  for (const path of ["/api/settings", "/api/history", `/api/runs/${run.id}`]) seen.push(JSON.stringify((await app.call("GET", path)).body));
  seen.push(JSON.stringify((await app.call("POST", "/api/test", { service: "umans", name: "bad" })).body));
  for (const entry of readdirSync(app.folder, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) seen.push(readFileSync(join(entry.parentPath, entry.name), "utf8"));
  }
  expect(seen.length).toBeGreaterThan(6);
  for (const text of seen) {
    expect(text).not.toContain(KEY);
    expect(text).not.toContain(TOKEN);
  }
  standIn.close();
  app.close();
});

test("the server listens on this computer only", async () => {
  const app = createApp({ gateway: createPracticeGateway(0), defaults: practiceDefaults(), dataFolder: join(tmpdir(), "rsemble-none"), practice: true });
  const server = await listen(createServer(getRequestListener(app.fetch)), 0);
  const { address, port } = server.address() as AddressInfo;
  expect(address).toBe("127.0.0.1");
  const status = (host: string, headers = {}) =>
    new Promise((resolve) => {
      get({ host, port, path: "/api/settings", headers, timeout: 1000 }, (response) => resolve(response.statusCode))
        .on("error", () => resolve("refused"))
        .on("timeout", () => resolve("refused"));
    });
  expect(await status("127.0.0.1")).toBe(200);
  const outside = Object.values(networkInterfaces()).flatMap((list) => list ?? []).find((net) => net.family === "IPv4" && !net.internal);
  if (outside) expect(await status(outside.address)).toBe("refused");
  // Another website must not reach it through the visitor's browser.
  expect(await status("127.0.0.1", { host: "evil.example" })).toBe(403);
  expect(await status("127.0.0.1", { origin: "https://evil.example" })).toBe(403);
  server.close();
});
