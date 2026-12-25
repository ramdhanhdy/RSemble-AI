import { ask, card, chooseJudge, expect, test } from "./helpers.ts";

test("ask a question and read the ranked result", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Ask 4 models" })).toBeDisabled();
  await expect(page.getByText("Practice Alder, Practice Birch, Practice Cedar, Practice Maple · judged by Practice Judge")).toBeVisible();
  await ask(page, "Is the ranked result shown?");

  await expect(page.getByRole("heading", { name: "Getting 4 answers" })).toBeVisible();
  await expect(page.getByTestId("progress-row")).toHaveCount(4);
  await expect(page.getByText(/^Writing · \d+ words?$/).first()).toBeVisible();
  await expect(page.getByText(/^Done · [\d.]+ s$/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Practice Judge is judging, names hidden" })).toBeVisible();

  await expect(page.getByText("Best answer")).toBeVisible();
  await expect(page.getByText("Why it won:")).toBeVisible();
  await expect(page.getByText("What it missed:")).toBeVisible();
  const scores = (await page.locator(".score").allTextContents()).map(Number.parseFloat);
  expect(scores).toHaveLength(4);
  expect(scores).toEqual(scores.toSorted((a, b) => b - a));

  const second = page.locator("details").first();
  await expect(second.getByText("Good:")).toBeHidden();
  await second.locator("summary").click();
  await expect(second.getByText("Good:")).toBeVisible();
  await expect(second.getByText("Missed:")).toBeVisible();
  await expect(page.getByText("They agree")).toBeVisible();
  await expect(page.getByText("They differ")).toBeVisible();
  await expect(page.getByText(/^Judged by Practice Judge with the model names hidden · \d+ \w+ · \d+ seconds?$/)).toBeVisible();

  await page.getByRole("link", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("link", { name: /Is the ranked result shown\?.*Best: .* · 4 models · Today/ })).toBeVisible();
});

test("copy puts the best answer on the clipboard", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await ask(page, "Copy me?", ["Practice Birch", "Practice Cedar"]);
  await page.getByRole("button", { name: "Copy answer" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("This is a practice answer. No AI model wrote it.");
});

test("fewer than two models disables the button and says why", async ({ page }) => {
  await page.getByLabel("Your question").fill("Enough models?");
  await page.getByRole("button", { name: "Change" }).click();
  for (const name of ["Practice Alder", "Practice Birch", "Practice Cedar"]) await page.getByRole("button", { name }).click();
  await expect(page.getByRole("button", { name: "Ask 1 models" })).toBeDisabled();
  await expect(page.getByText("Pick at least two models to compare.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Practice Holly" })).toBeDisabled();
  // The choice was for that question only.
  await page.reload();
  await expect(page.getByRole("button", { name: "Ask 4 models" })).toBeVisible();
});

test("combine all answers and go back to the best one", async ({ page }) => {
  await ask(page, "Can this be combined?");
  await page.getByRole("button", { name: "Combine all 4 into one" }).click();
  await expect(page.getByRole("button", { name: "Writing one answer…" })).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Written by Practice Judge from 4 answers" })).toBeVisible();
  await expect(page.getByText("The answers it used")).toBeVisible();
  await expect(page.locator("details")).toHaveCount(4);
  await page.getByRole("button", { name: "Back to the best answer" }).click();
  await expect(page.getByText("Best answer")).toBeVisible();
  await expect(page.locator("details")).toHaveCount(3);
  // The combined answer is kept with the run.
  await page.reload();
  await expect(page.getByText("Combined answer")).toBeVisible();
});

test("one model fails and the others continue", async ({ page }) => {
  await ask(page, "What if one fails?", ["Practice Alder", "Practice Cedar", "Practice Thorn (always fails)"]);
  await expect(page.getByText(/^Failed · The practice service has a problem/)).toBeVisible();
  await expect(page.getByText("Best answer")).toBeVisible();
  await expect(page.getByRole("button", { name: "Combine all 2 into one" })).toBeVisible();
  await expect(page.getByText("1 model did not answer")).toBeVisible();
  await expect(card(page, "Practice Thorn")).toContainText("The practice service has a problem on its side.");
});

test("only one model answers", async ({ page }) => {
  await ask(page, "What if only one answers?", ["Practice Cedar", "Practice Thorn (always fails)"]);
  await expect(page.getByText("Only one model answered, so there is nothing to compare.")).toBeVisible();
  await expect(page.locator(".score")).toHaveCount(0);
});

test("no model answers, and asking again starts a new run", async ({ page }) => {
  await ask(page, "What if none answers?", ["Practice Thorn (always fails)", "Broken Judge (always fails)"]);
  await expect(page.getByRole("heading", { name: "No model answered" })).toBeVisible();
  const first = page.url();
  await page.getByRole("button", { name: "Ask again" }).click();
  await expect(page).not.toHaveURL(first);
  await expect(page.getByRole("heading", { name: "No model answered" })).toBeVisible();
});

test("judging fails, and Judge again works with another judge", async ({ page }) => {
  await chooseJudge(page, "broken-judge");
  await ask(page, "What if judging fails?");
  await expect(page.getByText("Judging failed")).toBeVisible();
  await expect(page.getByText("The judge replied twice, and neither reply gave every answer a score and a reason.")).toBeVisible();
  await expect(page.locator("details")).toHaveCount(4);
  await expect(page.locator(".score")).toHaveCount(0);
  await expect(page.getByText("Best answer")).toHaveCount(0);

  await chooseJudge(page, "judge");
  await page.getByRole("button", { name: "Judge again" }).click();
  await expect(page.getByRole("heading", { name: "Practice Judge is judging, names hidden" })).toBeVisible();
  await expect(page.getByText("Best answer")).toBeVisible();
  await expect(page.locator(".score")).toHaveCount(4);
});

test("stop cancels the run and saves nothing", async ({ page }) => {
  await ask(page, "Will this be stopped?");
  await expect(page.getByText(/^Writing/).first()).toBeVisible();
  // A reload in the middle keeps following the same run.
  await page.reload();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("heading", { name: "What do you want answered?" })).toBeVisible();
  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
  await expect(page.getByText("Will this be stopped?")).toHaveCount(0);
});

test("Judge now scores the answers that are in and names the models stopped early", async ({ page }) => {
  await ask(page, "Can the judge start early?");
  await page.getByRole("button", { name: /^Judge the \d answers now$/ }).click();
  await expect(page.getByText("Best answer")).toBeVisible();
  await expect(page.getByText(/ · Stopped early: Practice \w+(, Practice \w+)?$/)).toBeVisible();
  await expect(page.getByText("did not answer")).toHaveCount(0);
  expect([2, 3]).toContain(await page.locator(".score").count());
});

test("the standings open in the judge's order with the names hidden, then sort by score", async ({ page }) => {
  await ask(page, "Do the standings sort themselves?");
  const board = page.getByRole("list", { name: "Standings" });
  await expect(page.getByText("As the judge saw them")).toBeVisible();
  expect(await board.locator(".rank").allTextContents()).toEqual(["A", "B", "C", "D"]);

  await expect(page.getByText("Standings", { exact: true })).toBeVisible();
  expect(await board.locator(".rank").allTextContents()).toEqual(["1", "2", "3", "4"]);
  const scores = await page.locator("details .score, .best .score").allTextContents();
  await expect.poll(() => board.locator(".points").allTextContents()).toEqual(scores.map((score) => Number.parseFloat(score).toFixed(1)).toSorted().toReversed());
  await expect(board.getByText("Practice Maple")).toBeVisible();

  // Opened again later, the result is simply there.
  await page.reload();
  await expect(page.getByText("Standings", { exact: true })).toBeVisible();
  await expect(page.getByText("As the judge saw them")).toHaveCount(0);
});
