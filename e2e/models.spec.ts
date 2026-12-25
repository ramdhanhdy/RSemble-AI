import { ask, expect, expectNoSidewaysScroll, test } from "./helpers.ts";

test("a model can be added only after its test", async ({ page }) => {
  await page.goto("/#/models");
  await page.getByRole("button", { name: "Add a model" }).click();
  const add = page.getByRole("button", { name: "Add", exact: true });
  const name = page.getByLabel("Model name");
  const testIt = page.getByRole("button", { name: "Test", exact: true });
  await expect(add).toBeDisabled();
  await expect(page.getByText("Test the model before adding it.")).toBeVisible();

  await name.fill("a missing model");
  await testIt.click();
  await expect(page.getByText("Practice service does not know this model.")).toBeVisible();
  await expect(add).toBeDisabled();

  const fresh = `Practice Rowan ${Date.now()}`;
  await name.fill(fresh);
  await testIt.click();
  await expect(page.getByText(`${fresh} answered in 0.1 seconds.`)).toBeVisible();
  await expect(add).toBeEnabled();
  // Changing the name makes the test worthless.
  await name.fill(`${fresh}x`);
  await expect(add).toBeDisabled();
  await name.fill(fresh);
  await testIt.click();
  await add.click();
  await expect(page.getByRole("checkbox", { name: `${fresh} answers by default` })).not.toBeChecked();
});

test("a judge that also answers brings a warning", async ({ page }) => {
  await page.goto("/#/models");
  const warning = page.getByText("Practice Judge is also answering, so it would score its own answer. Pick a judge that is not answering.");
  await expect(page.getByText("The judge scores every answer without seeing which model wrote it.")).toBeVisible();
  await page.getByRole("checkbox", { name: "Practice Judge answers by default" }).check();
  await expect(warning).toBeVisible();
  await page.getByLabel("Judge model").selectOption("Broken Judge (always fails)");
  await expect(warning).toBeHidden();
});

test("switches and efforts are kept, and connections can be tested", async ({ page }) => {
  await page.goto("/#/models");
  await page.getByRole("checkbox", { name: "Practice Maple answers by default" }).uncheck();
  await page.getByLabel("Practice Birch effort").selectOption("Low");
  await expect(page.getByLabel("Practice Birch effort")).toHaveValue("low");
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Practice Maple answers by default" })).not.toBeChecked();
  await expect(page.getByLabel("Practice Birch effort")).toHaveValue("low");
  await expect(page.getByText("Needs a key", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Test Practice service" }).click();
  await expect(page.getByText("Practice service answered in 0.1 seconds.")).toBeVisible();
  await page.getByRole("link", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("button", { name: "Ask 3 models" })).toBeVisible();
});

test("the theme follows the system until it is switched by hand", async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(background).toBe("rgb(243, 240, 232)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(background).toBe("rgb(10, 10, 11)");
  await page.getByRole("button", { name: "Light" }).click();
  expect(await background()).toBe("rgb(243, 240, 232)");
  await page.reload();
  await expect(page.getByRole("button", { name: "Dark" })).toBeVisible();
  expect(await background()).toBe("rgb(243, 240, 232)");
});

test("nothing scrolls sideways at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const long = `A word without any break: ${"x".repeat(120)}`;
  await page.getByRole("button", { name: "Add judging notes" }).click();
  await ask(page, long, ["Practice Alder", "Practice Maple", "Practice Thorn (always fails)"]);
  await expectNoSidewaysScroll(page);
  await expect(page.getByTestId("progress-row")).toHaveCount(3);
  await expectNoSidewaysScroll(page);
  await expect(page.getByText("Best answer")).toBeVisible();
  await page.locator("summary").click();
  await expectNoSidewaysScroll(page);

  // More questions than fit: the table scrolls inside its card.
  for (const model of ["alder", "maple"]) await page.request.put("/api/models", { data: { key: `practice:${model}`, on: false } });
  const questions = Array.from({ length: 9 }, (_, index) => ({ title: `Question ${index + 1}`, question: `${index}?` }));
  const set = await (await page.request.post("/api/sets", { data: { name: "Many", questions } })).json();
  const { id } = await (await page.request.post(`/api/sets/${set.id}/run`)).json();
  await page.goto(`/#/set-run/${id}`);
  await expect(page.getByRole("heading", { name: "Question 1 of 9" })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expect(page.getByRole("table")).toBeVisible({ timeout: 60_000 });
  await expectNoSidewaysScroll(page);
  for (const address of [`set/${set.id}`, "sets", "history", "models", "ask"]) {
    await page.goto(`/#/${address}`);
    await expect(page.locator("main .item, main .mrow").first()).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test("a model can be removed, but not the judge", async ({ page }) => {
  await page.goto("/#/models");
  const fresh = `Practice Hazel ${Date.now()}`;
  await page.getByRole("button", { name: "Add a model" }).click();
  await page.getByLabel("Model name").fill(fresh);
  await page.getByRole("button", { name: "Test", exact: true }).click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const row = page.getByRole("checkbox", { name: `${fresh} answers by default` });
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: `Remove ${fresh}` }).click();
  await expect(row).toHaveCount(0);

  await page.getByRole("button", { name: "Remove Practice Judge" }).click();
  await expect(page.getByText("Practice Judge is the judge. Choose another judge before removing it.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Practice Judge answers by default" })).toBeVisible();
  await expectNoSidewaysScroll(page);
});
