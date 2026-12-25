import { describe, expect, test } from "vitest";
import { judgeAnswers } from "../src/server/judging/judge.ts";
import { ModelError } from "../src/server/models/gateway.ts";
import { JUDGE, judgeReply, labelsIn, scriptedGateway } from "./helpers.ts";

const answers = ["one", "two"];
const good = judgeReply({ one: 4.25, two: 1.0 });

function judge(...replies: Parameters<typeof scriptedGateway>[1] & {}) {
  const script = scriptedGateway({}, replies);
  const verdict = judgeAnswers({
    gateway: script.gateway,
    judge: JUDGE,
    question: "Why?",
    notes: "",
    answers,
    signal: new AbortController().signal,
  });
  return { ...script, verdict };
}

const mark = (label: unknown, more: object = {}) => ({ label, score: 3, reason: "Because.", good: "Yes.", missed: "No.", ...more });
const reply = (...marks: object[]) => JSON.stringify({ answers: marks, agree: [], differ: [] });

test("scores and reasons come back with the answer they belong to, exactly as given", async () => {
  const { verdict } = judge(good);
  const { marks, agree, differ } = await verdict;
  expect(marks.map((m) => m.score)).toEqual([4.25, 1.0]);
  expect(marks.map((m) => m.reason)).toEqual(["Reason for one", "Reason for two"]);
  expect(marks.map((m) => [m.good, m.missed])).toEqual([["Good in one", "Missed in one"], ["Good in two", "Missed in two"]]);
  expect(agree).toEqual(["They agree on one thing."]);
  expect(differ).toEqual(["They differ on another."]);
});

test("a reply wrapped in a code block or in prose is read", async () => {
  const { verdict, judged } = judge((request) => `Here you go {as asked}:\n\`\`\`json\n${good(request)}\n\`\`\`\nDone.`);
  expect((await verdict).marks[0]!.score).toBe(4.25);
  expect(judged).toHaveLength(1);
});

test("labels written as 'Answer A' are understood", async () => {
  const { verdict } = judge((request) => good(request).replaceAll('"label":"', '"label":"Answer '));
  expect((await verdict).marks.map((m) => m.score)).toEqual([4.25, 1.0]);
});

describe("an unusable reply is sent back once, saying what was wrong", () => {
  test.each([
    ["a missing score", reply(mark("A", { score: undefined }), mark("B")), /Answer A.*score/],
    ["a score that is text", reply(mark("A", { score: "4" }), mark("B")), /Answer A.*score/],
    ["a score below 1", reply(mark("A", { score: 0.5 }), mark("B")), /Answer A.*score/],
    ["a score above 5", reply(mark("A"), mark("B", { score: 5.1 })), /Answer B.*score/],
    ["a missing reason", reply(mark("A"), mark("B", { reason: undefined })), /Answer B.*reason/],
    ["a blank reason", reply(mark("A"), mark("B", { reason: "  " })), /Answer B.*reason/],
    ["a missing label", reply(mark("A")), /Answer B.*missing/],
    ["a repeated label", reply(mark("A"), mark("A"), mark("B")), /Answer A.*more than once/],
    ["an unknown label", reply(mark("A"), mark("B"), mark("C")), /Answer C.*does not exist/],
    ["no JSON", "I liked the first one.", /not valid JSON/],
    ["an empty reply", "", /not valid JSON/],
  ])("%s", async (_name, bad, problem) => {
    const { verdict, judged } = judge(bad, good);
    expect((await verdict).marks.map((m) => m.score)).toEqual([4.25, 1.0]);
    expect(judged).toHaveLength(2);
    expect(judged[1]!.prompt).toMatch(problem);
    // The second request shows the same answers under the same labels.
    expect(labelsIn(judged[1]!.prompt)).toEqual(labelsIn(judged[0]!.prompt));
  });
});

test("a second unusable reply means judging has failed, with the reason", async () => {
  const { verdict, judged } = judge("nonsense", reply(mark("A")), good);
  await expect(verdict).rejects.toThrow("neither reply gave every answer a score and a reason");
  expect(judged).toHaveLength(2);
});

test("a judge that cannot be reached fails at once with its reason", async () => {
  const { verdict, judged } = judge(new ModelError("No credit left."), good);
  await expect(verdict).rejects.toThrow("No credit left.");
  expect(judged).toHaveLength(1);
});
