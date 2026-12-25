// The four services and how each is reached through pi-ai.
import type { Api, Model, Provider } from "@earendil-works/pi-ai";
import { anthropicMessagesApi } from "@earendil-works/pi-ai/api/anthropic-messages.lazy";
import { createProvider } from "@earendil-works/pi-ai/models";
import { googleProvider } from "@earendil-works/pi-ai/providers/google";
import { openaiProvider } from "@earendil-works/pi-ai/providers/openai";
import { openrouterProvider } from "@earendil-works/pi-ai/providers/openrouter";
import type { KeyName } from "./keys.ts";

export interface Service {
  id: string;
  name: string;
  /** The pi-ai provider behind the service. */
  provider: Provider;
  api: Api;
  baseUrl: string;
  /** Asked when the service itself is tested. Small and cheap. */
  testModel: string;
  /** Absent for the ChatGPT plan, which is a sign-in. */
  keyName?: KeyName;
}

export const MAX_ANSWER_TOKENS = 32_000;

/** Settings for a model that pi-ai has no entry for, such as one released after this version. */
export function plainModel(id: string, name: string, service: Pick<Service, "api" | "baseUrl"> & { provider: { id: string } }): Model<Api> {
  return {
    id,
    name,
    api: service.api,
    provider: service.provider.id,
    baseUrl: service.baseUrl,
    reasoning: true,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 0, // Unknown, so pi-ai does not limit the answer by it.
    maxTokens: MAX_ANSWER_TOKENS,
  };
}

const UMANS_URL = "https://api.code.umans.ai";
const UMANS_MODELS = {
  "umans-kimi-k3.1-pro": "Kimi K3.1 Pro",
  "umans-glm-5.3": "GLM 5.3",
  "umans-deepseek-v4.1-flash": "DeepSeek V4.1 Flash",
  "umans-ergo": "Ergo",
};

function umansProvider(): Provider {
  const origin = { api: "anthropic-messages", baseUrl: UMANS_URL, provider: { id: "umans" } };
  return createProvider({
    id: "umans",
    name: "Umans",
    baseUrl: UMANS_URL,
    auth: {
      apiKey: {
        name: "Umans key",
        async resolve({ ctx }) {
          const apiKey = await ctx.env("UMANS_API_KEY");
          return apiKey ? { auth: { apiKey } } : undefined;
        },
      },
    },
    models: Object.entries(UMANS_MODELS).map(([id, name]) => plainModel(id, name, origin)),
    api: { "anthropic-messages": anthropicMessagesApi() },
  });
}

export function createServices(): Service[] {
  return [
    {
      id: "openrouter",
      name: "OpenRouter",
      provider: openrouterProvider(),
      api: "openai-completions",
      baseUrl: "https://openrouter.ai/api/v1",
      testModel: "openai/gpt-5.6-luna",
      keyName: "OPENROUTER_API_KEY",
    },
    {
      id: "chatgpt",
      name: "ChatGPT plan",
      provider: openaiProvider(),
      api: "openai-responses",
      baseUrl: "https://api.openai.com/v1",
      testModel: "gpt-5.6-luna",
    },
    {
      id: "umans",
      name: "Umans",
      provider: umansProvider(),
      api: "anthropic-messages",
      baseUrl: UMANS_URL,
      testModel: "umans-flash",
      keyName: "UMANS_API_KEY",
    },
    {
      id: "gemini",
      name: "Gemini",
      provider: googleProvider(),
      api: "google-generative-ai",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      testModel: "gemini-3.8-flash",
      keyName: "GEMINI_API_KEY",
    },
  ];
}
