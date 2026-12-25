import { expect, test } from "vitest";
import { plainReason } from "../src/server/models/plain-errors.ts";

const reason = (detail: string, status?: number) =>
  plainReason({ service: "OpenRouter", detail, refused: "OpenRouter did not accept the key.", secrets: [], ...(status !== undefined && { status }) });

test("a dropped connection is not called a refusal", () => {
  const lost = "The connection to OpenRouter was lost before the answer finished. Try again.";
  expect(reason("Network connection lost.", 200)).toBe(lost);
  expect(reason('{"error":{"message":"Network connection lost."}}', 200)).toBe(lost);
  expect(reason("terminated", 200)).toBe(lost);
  expect(reason("fetch failed")).toBe("OpenRouter could not be reached. Check the internet connection.");
});

test("a failure without an error code from the service is not called a refusal", () => {
  expect(reason("Provider returned error", 200)).toBe("OpenRouter stopped before the answer finished: Provider returned error");
  expect(reason("")).toBe("OpenRouter did not answer.");
});

test("refused is said when the service answered with an error code", () => {
  expect(reason('{"error":{"message":"Bad request shape"}}', 400)).toBe("OpenRouter refused the request: Bad request shape");
});

test("a name the service does not know is said plainly", () => {
  expect(reason('{"error":{"message":"DeepSeek V4 Flash is not a valid model ID","code":400}}', 400)).toBe("OpenRouter does not know this model.");
});
