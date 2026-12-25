import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createRealGateway } from "../src/server/models/real.ts";
import type { ModelUse } from "../src/shared/types.ts";
import { type Answer, startStandIn } from "./stand-in.ts";

const KEY = "sk-umans-very-secret-0123456789";
const signal = new AbortController().signal;
let folder: string;
let answer: Answer;
let standIn: Awaited<ReturnType<typeof startStandIn>>;
let gateway: ReturnType<typeof createRealGateway>;

const kimi: ModelUse = { service: "umans", modelId: "umans-kimi-k3.1-pro", name: "Kimi", effort: "default" };
const luna: ModelUse = { service: "openrouter", modelId: "openai/gpt-5.6-luna", name: "Luna", effort: "default" };

beforeEach(async () => {
  // Keys in the surrounding environment must never be used.
  for (const name of ["OPENROUTER_API_KEY", "UMANS_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY"]) vi.stubEnv(name, "ambient-key");
  folder = mkdtempSync(join(tmpdir(), "rsemble-"));
  answer = { pieces: ["Hello ", "there"] };
  standIn = await startStandIn(() => answer);
  writeFileSync(join(folder, "keys"), `UMANS_API_KEY=${KEY}\nOPENROUTER_API_KEY=${KEY}\n`);
  gateway = createRealGateway({
    envFile: join(folder, "keys"),
    dataFolder: folder,
    addresses: { umans: standIn.address, openrouter: `${standIn.address}/v1` },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  standIn.close();
  rmSync(folder, { recursive: true });
});

test("Umans is asked through Anthropic-style messages with the key from the file", async () => {
  const pieces: string[] = [];
  const text = await gateway.stream(kimi, { system: "Be kind.", prompt: "Hi" }, { signal, onText: (piece) => pieces.push(piece) });
  expect(text).toBe("Hello there");
  expect(pieces).toEqual(["Hello ", "there"]);
  const [request] = standIn.received;
  expect(request!.path).toMatch(/^\/v1\/messages/);
  expect(request!.headers["x-api-key"]).toBe(KEY);
  expect(request!.body.model).toBe("umans-kimi-k3.1-pro");
  expect(JSON.stringify(request!.body.system)).toContain("Be kind.");
  expect(JSON.stringify(request!.body.messages)).toContain("Hi");
});

test("OpenRouter is asked through chat completions", async () => {
  expect(await gateway.stream(luna, { prompt: "Hi" }, { signal })).toBe("Hello there");
  const [request] = standIn.received;
  expect(request!.path).toBe("/v1/chat/completions");
  expect(request!.headers.authorization).toBe(`Bearer ${KEY}`);
  expect(request!.body.model).toBe("openai/gpt-5.6-luna");
});

test("default effort leaves thinking to the service, other efforts are passed on", async () => {
  await gateway.stream(kimi, { prompt: "Hi" }, { signal });
  await gateway.stream({ ...kimi, effort: "high" }, { prompt: "Hi" }, { signal });
  await gateway.stream(luna, { prompt: "Hi" }, { signal });
  await gateway.stream({ ...luna, effort: "low" }, { prompt: "Hi" }, { signal });
  const bodies = standIn.received.map((request) => request.body);
  expect(bodies[0]!.thinking).toBeUndefined();
  expect(bodies[1]!.thinking).toMatchObject({ type: "enabled" });
  expect(bodies[2]!.reasoning).toBeUndefined();
  expect(bodies[3]!.reasoning).toMatchObject({ effort: "low" });
});

test.each([
  [401, "Umans did not accept the key."],
  [402, "Umans says there is no credit left."],
  [404, "Umans does not know this model."],
  [400, "Umans refused the request: Bad thing [hidden] happened"],
])("a %i from the service becomes plain words without the key", async (status, message) => {
  answer = { status, body: JSON.stringify({ type: "error", error: { type: "x", message: `Bad thing ${KEY} happened` } }) };
  await expect(gateway.stream(kimi, { prompt: "Hi" }, { signal })).rejects.toThrow(message);
});

test("a service that cannot be reached is named", async () => {
  standIn.close();
  await expect(gateway.stream(luna, { prompt: "Hi" }, { signal })).rejects.toThrow("OpenRouter could not be reached.");
});

test("a connection that drops in the middle of an answer is called lost, not refused", async () => {
  answer = { pieces: ["Hello"], drop: true };
  await expect(gateway.stream(luna, { prompt: "Hi" }, { signal })).rejects.toThrow("The connection to OpenRouter was lost before the answer finished.");
  await expect(gateway.stream(kimi, { prompt: "Hi" }, { signal })).rejects.toThrow("The connection to Umans was lost before the answer finished.");
});

test("an answer cut off by the length limit is a failure", async () => {
  answer = { pieces: ["Half an ans"], stop: "length" };
  await expect(gateway.stream(kimi, { prompt: "Hi" }, { signal })).rejects.toThrow("cut off");
});

test("stopping closes the connection to the service", async () => {
  answer = { pieces: ["Hello"], hang: true };
  const stop = new AbortController();
  const asked = gateway.stream(luna, { prompt: "Hi" }, { signal: stop.signal });
  await vi.waitFor(() => expect(standIn.received).toHaveLength(1));
  stop.abort();
  await expect(asked).rejects.toThrow(/abort/i);
  await vi.waitFor(() => expect(standIn.hungUp()).toBe(1));
});

test("readiness says exactly what to do, and follows the key file without a restart", async () => {
  const model = { service: "gemini", modelId: "gemini-3.8-flash", name: "Gemini 3.8 Flash", effort: "default", on: true } as const;
  const before = await gateway.list([model]);
  expect(before.services.map((service) => [service.name, service.ready, service.status])).toEqual([
    ["OpenRouter", true, "Key found"],
    ["ChatGPT plan", false, "Not signed in. Run npm run login:chatgpt in the RSemble folder, then press Test."],
    ["Umans", true, "Key found"],
    ["Gemini", false, "No key yet. Add GEMINI_API_KEY to the .env file, then press Test."],
  ]);
  expect(before.models[0]).toMatchObject({ ready: false, needs: "Needs a Gemini key", serviceName: "Gemini" });
  expect((await gateway.test("gemini")).message).toBe("Gemini: still no key in the .env file.");

  writeFileSync(join(folder, "keys"), "GEMINI_API_KEY=abcdefgh\n");
  expect((await gateway.list([model])).models[0]).toMatchObject({ ready: true });
});

test("testing a model accepts its id or its known name", async () => {
  expect(await gateway.test("openrouter", "qwen4 max")).toEqual({
    ok: true,
    message: expect.stringMatching(/^Qwen4 Max answered in \d+\.\d seconds\.$/),
    model: { service: "openrouter", modelId: "qwen/qwen4-max", name: "Qwen4 Max" },
  });
  expect((await gateway.test("umans", "umans-brand-new")).model).toEqual({ service: "umans", modelId: "umans-brand-new", name: "umans-brand-new" });
  expect(standIn.received.map((request) => request.body.model)).toEqual(["qwen/qwen4-max", "umans-brand-new"]);
  answer = { status: 404, body: "{}" };
  expect(await gateway.test("umans", "Some Name")).toEqual({
    ok: false,
    message: "Umans does not know this model. Type the id Umans uses for it, such as umans-flash.",
  });
  answer = { status: 400, body: JSON.stringify({ error: { message: "Some Name is not a valid model ID", code: 400 } }) };
  expect((await gateway.test("openrouter", "Some Name")).message).toBe(
    "OpenRouter does not know this model. Type the id OpenRouter uses for it, such as openai/gpt-5.6-luna.",
  );
  // Testing the service itself gives no advice about names.
  expect((await gateway.test("openrouter")).message).toBe("OpenRouter does not know this model.");
});
