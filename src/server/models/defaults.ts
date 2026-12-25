// The models a new installation starts with. Everything here can be changed on the Models page.
import type { AnsweringModel, Effort, Settings } from "../../shared/types.ts";
import { modelKey } from "../../shared/types.ts";

const model = (service: string, modelId: string, name: string, on: boolean, effort: Effort = "default"): AnsweringModel => ({
  service,
  modelId,
  name,
  effort,
  on,
});

export function realDefaults(): Settings {
  const judge = model("chatgpt", "gpt-5.6-sol", "GPT-5.6 Sol", false);
  return {
    models: [
      model("umans", "umans-kimi-k3.1-pro", "Kimi K3.1 Pro", true, "high"),
      model("openrouter", "openai/gpt-5.6-luna", "GPT-5.6 Luna", true),
      model("openrouter", "x-ai/grok-4.5", "Grok 4.5", true),
      model("umans", "umans-glm-5.3", "GLM 5.3", true, "high"),
      model("openrouter", "deepseek/deepseek-v4-flash", "DeepSeek V4 Flash", true),
      model("gemini", "gemini-3.8-flash", "Gemini 3.8 Flash", false),
      judge,
    ],
    judge: { key: modelKey(judge), effort: "high" },
  };
}

export function practiceDefaults(): Settings {
  const judge = model("practice", "judge", "Practice Judge", false);
  return {
    models: [
      model("practice", "alder", "Practice Alder", true, "high"),
      model("practice", "birch", "Practice Birch", true),
      model("practice", "cedar", "Practice Cedar", true),
      model("practice", "maple", "Practice Maple", true),
      model("practice", "thorn", "Practice Thorn (always fails)", false),
      model("locked", "holly", "Practice Holly", false),
      judge,
      model("practice", "broken-judge", "Broken Judge (always fails)", false),
    ],
    judge: { key: modelKey(judge), effort: "high" },
  };
}
