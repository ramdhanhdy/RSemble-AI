import { ask, expect, test } from "./helpers.ts";

test("create a set, run it and open a question from the table", async ({ page }) => {
  await page.getByRole("link", { name: "Sets" }).click();
  await page.getByRole("link", { name: "New set" }).click();
  await page.getByLabel("Name of the set").fill("Business cases");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Business cases" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run this set with 4 models" })).toBeDisabled();

  for (const [title, question] of [["Board meeting", "What should the board hear?"], ["Mistake", "Delete me"], ["Free competitor", "What do we do?"]]) {
    await page.getByRole("button", { name: "Add a question" }).click();
    await page.getByLabel("Short title").fill(title!);
    await page.getByLabel("Question", { exact: true }).fill(question!);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(question!)).toBeVisible();
  }
  await page.getByRole("button", { name: "Edit Free competitor" }).click();
  await page.getByLabel("Question", { exact: true }).fill("What do we do in the next 30 days?");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("What do we do in the next 30 days?")).toBeVisible();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Edit Mistake" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("2. Free competitor")).toBeVisible();

  await page.getByRole("button", { name: "Run this set with 4 models" }).click();
  await expect(page.getByRole("heading", { name: "Question 1 of 2" })).toBeVisible();
  await expect(page.getByTestId("progress-row")).toHaveCount(4);
  await expect(page.getByText("Practice Judge is judging, names hidden")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Question 2 of 2" })).toBeVisible();

  await expect(page.getByRole("heading", { name: /had the best average|share the best average/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("columnheader")).toHaveText(["Model", "1", "2", "Average"]);
  const averages = (await page.locator("tbody tr td:last-child").allTextContents()).map(Number);
  expect(averages).toHaveLength(4);
  expect(averages).toEqual(averages.toSorted((a, b) => b - a));
  for (const column of [2, 3]) {
    const cells = page.locator(`tbody tr td:nth-child(${column})`);
    const best = Math.max(...(await cells.allTextContents()).map(Number));
    await expect(page.locator(`tbody tr td:nth-child(${column}).top`).first()).toHaveText(best.toFixed(1));
  }

  await page.getByRole("link", { name: /^2\. Free competitor/ }).click();
  await expect(page.getByText("Best answer")).toBeVisible();
  await expect(page.locator("main > p").nth(1)).toHaveText("What do we do in the next 30 days?");

  await page.getByRole("link", { name: "Sets", exact: true }).click();
  await expect(page.getByRole("link", { name: /Business cases.*2 questions · last run .* · best average: / })).toBeVisible();
  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByRole("link", { name: /^Set: Business cases/ })).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^What do we do/ })).toHaveCount(0);
});

test("search history by the words in the question", async ({ page }) => {
  for (const question of ["Should penguins fly south?", "Should owls sleep at night?"]) {
    await page.goto("/");
    await ask(page, question, ["Practice Birch", "Practice Cedar"]);
    await expect(page.getByText("Best answer")).toBeVisible();
  }
  await page.getByRole("link", { name: "History" }).click();
  await page.getByLabel("Search your questions").fill("south penguins");
  await expect(page.locator(".item")).toHaveCount(1);
  await expect(page.locator(".item")).toContainText("Should penguins fly south?");
  await page.getByLabel("Search your questions").fill("zebra");
  await expect(page.getByText("No question matches “zebra”.")).toBeVisible();
});
