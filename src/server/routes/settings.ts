import { Hono } from "hono";
import { type AnsweringModel, modelKey } from "../../shared/types.ts";
import type { SettingsView } from "../../shared/views.ts";
import { UserError } from "../user-error.ts";
import type { Tools } from "../work.ts";
import { effortOf, found, readBody, text } from "./body.ts";

export function settingsRoutes({ store, gateway }: Tools, practice: boolean): Hono {
  const routes = new Hono();
  /** Models that passed their test since the app started, by key. */
  const passed = new Set<string>();

  const view = async (): Promise<SettingsView> => {
    const { models, judge } = store.settings;
    return { practice, judge, ...(await gateway.list(models)) };
  };

  routes.get("/settings", async (c) => c.json(await view()));

  routes.put("/models", async (c) => {
    const { key, on, effort } = await readBody(c);
    const { models, judge } = store.settings;
    found(models.find((model) => modelKey(model) === key), "This model");
    const change = { ...(typeof on === "boolean" && { on }), ...(effort !== undefined && { effort: effortOf(effort) }) };
    store.saveSettings({ judge, models: models.map((model) => (modelKey(model) === key ? { ...model, ...change } : model)) });
    return c.json(await view());
  });

  routes.post("/models", async (c) => {
    const { service, modelId, name } = await readBody(c);
    const added: AnsweringModel = { service: text(service), modelId: text(modelId), name: text(name), effort: "default", on: false };
    const key = modelKey(added);
    if (!passed.has(key)) throw new UserError("Test the model before adding it.");
    const { models, judge } = store.settings;
    const listed = models.find((model) => modelKey(model) === key);
    if (listed) throw new UserError(`${listed.name} is already in the list.`);
    store.saveSettings({ judge, models: [...models, added] });
    return c.json(await view());
  });

  routes.delete("/models", async (c) => {
    const { key } = await readBody(c);
    const { models, judge } = store.settings;
    const { name } = found(models.find((model) => modelKey(model) === key), "This model");
    if (key === judge.key) throw new UserError(`${name} is the judge. Choose another judge before removing it.`);
    store.saveSettings({ judge, models: models.filter((model) => modelKey(model) !== key) });
    return c.json(await view());
  });

  routes.put("/judge", async (c) => {
    const { key, effort } = await readBody(c);
    const { models } = store.settings;
    const judge = found(models.find((model) => modelKey(model) === key), "This model");
    store.saveSettings({ models, judge: { key: modelKey(judge), effort: effortOf(effort) } });
    return c.json(await view());
  });

  routes.post("/test", async (c) => {
    const { service, name } = await readBody(c);
    const typed = text(name);
    // A name that is already in the list stands for that model.
    const listed = store.settings.models.find((model) => model.service === service && model.name.toLowerCase() === typed.toLowerCase());
    const result = await gateway.test(text(service), listed?.modelId ?? (typed || undefined));
    if (result.ok && result.model) passed.add(modelKey(result.model));
    return c.json(result);
  });

  return routes;
}
