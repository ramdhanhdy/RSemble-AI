import type { Mark, ModelUse } from "../../shared/types.ts";
import type { ModelGateway } from "../models/gateway.ts";
import { type ParsedReply, parseReply, UnusableReply } from "./reply.ts";
import { judgeRequest, labelAnswers, retryRequest } from "./request.ts";

export interface JudgeTask {
  gateway: ModelGateway;
  judge: ModelUse;
  question: string;
  notes: string;
  answers: string[];
  signal: AbortSignal;
}

export interface Verdict {
  /** In the order of the answers given. */
  marks: Mark[];
  agree: string[];
  differ: string[];
}

/** Has the judge score every answer. An unusable reply is sent back once; a second one is an error. */
export async function judgeAnswers({ gateway, judge, question, notes, answers, signal }: JudgeTask): Promise<Verdict> {
  const labelled = labelAnswers(answers);
  const labels = labelled.map((answer) => answer.label);
  const request = judgeRequest(question, notes, labelled);

  let parsed: ParsedReply;
  try {
    parsed = parseReply(await gateway.stream(judge, request, { signal }), labels);
  } catch (error) {
    if (!(error instanceof UnusableReply)) throw error;
    parsed = await secondTry(error.message);
  }

  const marks: Mark[] = [];
  for (const { label, index } of labelled) marks[index] = parsed.marks.get(label)!;
  return { marks, agree: parsed.agree, differ: parsed.differ };

  async function secondTry(problem: string): Promise<ParsedReply> {
    const reply = await gateway.stream(judge, retryRequest(request, problem), { signal });
    try {
      return parseReply(reply, labels);
    } catch (error) {
      if (!(error instanceof UnusableReply)) throw error;
      throw new UnusableReply("The judge replied twice, and neither reply gave every answer a score and a reason.");
    }
  }
}
