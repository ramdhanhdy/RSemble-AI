import { afterEach, expect, test, vi } from "vitest";
import { performRun } from "../src/server/run.ts";
import { judgeRequest, labelAnswers } from "../src/server/judging/request.ts";
import { JUDGE, judgeReply, labelsIn, scriptedGateway, use } from "./helpers.ts";

afterEach(() => vi.restoreAllMocks());

const texts = { "Kestrel Nine": "first text", "Osprey Mini": "I am Osprey Mini, made by Birdworks.", "Heron Max": "third text" };
const models = [use("Kestrel Nine", "umans"), use("Osprey Mini", "gemini"), use("Heron Max", "openrouter")];

test("the judge request holds no model name, service name or setting outside the answers", async () => {
  const { gateway, judged } = scriptedGateway(texts, [
    judgeReply({ "first text": 4, "I am Osprey Mini, made by Birdworks.": 3, "third text": 2 }),
  ]);
  await performRun({ question: "Which way is north?", notes: "Prefer short answers.", models, judge: JUDGE }, gateway, {
    signal: new AbortController().signal,
  });

  expect(judged).toHaveLength(1);
  const request = judged[0]!;
  expect(Object.keys(request).toSorted()).toEqual(["prompt", "system"]);
  expect(request.prompt).toContain("Which way is north?");
  expect(request.prompt).toContain("Prefer short answers.");

  const answers = labelsIn(request.prompt);
  expect([...answers.keys()]).toEqual(["Answer A", "Answer B", "Answer C"]);
  // Answer texts are sent unchanged, even when a model names itself.
  expect([...answers.values()].toSorted()).toEqual(Object.values(texts).toSorted());

  let outside = `${request.system}\n${request.prompt}`;
  for (const text of answers.values()) outside = outside.replace(text, "");
  const secrets = [...models, JUDGE].flatMap((model) => [model.name, model.modelId, model.service, `effort: ${model.effort}`]);
  for (const secret of [...secrets, "OpenRouter", "Umans", "ChatGPT", "Birdworks"]) {
    expect(outside.toLowerCase()).not.toContain(secret.toLowerCase());
  }
});

test("answers are shuffled, and not with Math.random", () => {
  vi.spyOn(Math, "random").mockReturnValue(0);
  const orders = new Set<string>();
  for (let i = 0; i < 300; i++) {
    orders.add(labelAnswers(["1", "2", "3"]).map((answer) => answer.text).join(""));
  }
  expect([...orders].toSorted()).toEqual(["123", "132", "213", "231", "312", "321"]);
});

test("empty judging notes are left out", () => {
  expect(judgeRequest("Why?", "  ", labelAnswers(["a", "b"])).prompt).not.toMatch(/notes/i);
});
