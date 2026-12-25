import { expect, type Page, test as base } from "@playwright/test";

const ON = ["alder", "birch", "cedar", "maple"];
const ALL = [...ON, "thorn", "judge", "broken-judge"];

/** Every check starts from the same models and judge, and fails on any error in the page. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const model of ALL) {
      // oxlint-disable-next-line no-await-in-loop -- each change is stored before the next
      await page.request.put("/api/models", { data: { key: `practice:${model}`, on: ON.includes(model) } });
    }
    await chooseJudge(page, "judge");
    await page.goto("/");
    await use(page);
    expect(errors).toEqual([]);
  },
});

export { expect };

export const chooseJudge = (page: Page, model: string) =>
  page.request.put("/api/judge", { data: { key: `practice:${model}`, effort: "high" } });

/** Types a question, answers it with exactly the given models and starts the run. */
export async function ask(page: Page, question: string, models?: string[]) {
  await page.getByLabel("Your question").fill(question);
  if (models) {
    await page.getByRole("button", { name: "Change" }).click();
    for (const chip of await page.locator(".chip:enabled").all()) {
      const wanted = models.includes((await chip.textContent()) ?? "");
      if (wanted !== ((await chip.getAttribute("aria-pressed")) === "true")) await chip.click();
    }
  }
  await page.getByRole("button", { name: /^Ask \d+ models$/ }).click();
}

export const card = (page: Page, text: string) => page.locator(".card", { hasText: text });

export async function expectNoSidewaysScroll(page: Page) {
  const { wide, view } = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, view: innerWidth }));
  expect(wide).toBeLessThanOrEqual(view);
}
