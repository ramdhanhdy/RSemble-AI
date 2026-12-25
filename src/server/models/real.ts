// The real services. This and its neighbours are the only code that sees keys, tokens or pi-ai.
import type { Api, AssistantMessage, Model } from "@earendil-works/pi-ai";
import { createModels } from "@earendil-works/pi-ai/models";
import type { ModelUse } from "../../shared/types.ts";
import { CHATGPT_PROVIDER, type ChatGptStore, createChatGptStore } from "./chatgpt-store.ts";
import { ModelError, type ModelGateway, type ModelRequest, type StreamOptions, type TestResult } from "./gateway.ts";
import { type Keys, type KeyName, readKeys } from "./keys.ts";
import { listing, type ServiceState } from "./listing.ts";
import { plainReason, unknownModel } from "./plain-errors.ts";
import { createServices, MAX_ANSWER_TOKENS, plainModel, type Service } from "./services.ts";

const LONGEST_WAIT_MINUTES = 15;
const TEST_REQUEST: ModelRequest = { prompt: "Reply with the word OK." };

export interface RealOptions {
  envFile: string;
  dataFolder: string;
  /** Other addresses for services, so tests can use a local server. */
  addresses?: Record<string, string>;
}

/** Removes OpenRouter's "Maker: " in front of a model's name. */
const shortName = (name: string) => name.replace(/^[^:]+: /, "");

const secretsIn = async (keys: Keys, store: ChatGptStore): Promise<string[]> => {
  const signIn = await store.read(CHATGPT_PROVIDER);
  return [...Object.values(keys), ...(signIn?.type === "oauth" ? [signIn.access, signIn.refresh] : [])];
};

export function createRealGateway({ envFile, dataFolder, addresses = {} }: RealOptions): ModelGateway {
  const services = createServices();
  const store = createChatGptStore(dataFolder);
  const models = createModels({
    credentials: store,
    // Only the key file counts. A key that happens to be in the surrounding environment is never used.
    authContext: { env: async (name) => readKeys(envFile)[name as KeyName], fileExists: async () => false },
    identity: { userAgent: { custom: "RSemble" } },
  });
  for (const service of services) models.setProvider(service.provider);

  function serviceOf(id: string): Service {
    const service = services.find((candidate) => candidate.id === id);
    if (!service) throw new ModelError("This service is not available.");
    return service;
  }

  async function stateOf({ id, name, keyName }: Service): Promise<ServiceState> {
    if (keyName) {
      const ready = readKeys(envFile)[keyName] !== undefined;
      const status = ready ? "Key found" : `No key yet. Add ${keyName} to the .env file, then press Test.`;
      return { id, name, ready, status, needs: `Needs ${/^[AEIOU]/.test(name) ? "an" : "a"} ${name} key` };
    }
    const ready = (await store.read(CHATGPT_PROVIDER)) !== undefined;
    const status = ready ? "Signed in" : "Not signed in. Run npm run login:chatgpt in the RSemble folder, then press Test.";
    return { id, name, ready, status, needs: "Needs a ChatGPT sign-in" };
  }

  /** Finds a model by its id or its name. Anything unknown is taken as an id the service may know. */
  function findModel(service: Service, wanted: string): Model<Api> {
    const known = service.provider.getModels();
    const same = (text: string) => text.toLowerCase() === wanted.toLowerCase();
    const model =
      known.find(({ id }) => same(id)) ?? known.find(({ name }) => same(shortName(name))) ?? plainModel(wanted, wanted, service);
    return { ...model, baseUrl: addresses[service.id] ?? model.baseUrl };
  }

  async function ask(service: Service, model: Model<Api>, effort: ModelUse["effort"], request: ModelRequest, options: StreamOptions) {
    const tooLong = AbortSignal.timeout(LONGEST_WAIT_MINUTES * 60_000);
    let status: number | undefined;
    const context = {
      ...(request.system && { systemPrompt: request.system }),
      messages: [{ role: "user" as const, content: request.prompt, timestamp: Date.now() }],
    };
    const settings = {
      signal: AbortSignal.any([options.signal, tooLong]),
      maxTokens: Math.min(model.maxTokens, MAX_ANSWER_TOKENS),
      maxRetries: 1,
      cacheRetention: "none" as const,
      onResponse: (response: { status: number }) => {
        status = response.status;
      },
    };
    // Without an effort pi-ai would switch thinking off. Marking "off" as unsupported leaves it to the service.
    const events =
      effort === "default"
        ? models.stream({ ...model, thinkingLevelMap: { ...model.thinkingLevelMap, off: null } }, context, settings)
        : models.streamSimple(model, context, { ...settings, reasoning: effort });
    for await (const event of events) if (event.type === "text_delta") options.onText?.(event.delta);
    const message = await events.result();
    options.signal.throwIfAborted();
    if (tooLong.aborted) throw new ModelError(`It did not finish within ${LONGEST_WAIT_MINUTES} minutes.`);
    if (message.stopReason === "error" || message.stopReason === "aborted") throw await failure(service, message, status);
    return message;
  }

  async function failure(service: Service, message: AssistantMessage, status?: number): Promise<ModelError> {
    const refused = service.keyName
      ? `${service.name} did not accept the key.`
      : "The ChatGPT sign-in was not accepted. Run npm run login:chatgpt again.";
    const secrets = await secretsIn(readKeys(envFile), store);
    const answered = status === undefined ? {} : { status };
    return new ModelError(plainReason({ service: service.name, ...answered, detail: message.errorMessage ?? "", refused, secrets }));
  }

  async function test(id: string, name?: string): Promise<TestResult> {
    const service = serviceOf(id);
    if (!(await stateOf(service)).ready) {
      const lacks = service.keyName ? "still no key in the .env file." : "still not signed in. Run npm run login:chatgpt.";
      return { ok: false, message: `${service.name}: ${lacks}` };
    }
    const model = findModel(service, name ?? service.testModel);
    const shown = shortName(model.name);
    const start = performance.now();
    try {
      await ask(service, model, "default", TEST_REQUEST, { signal: AbortSignal.timeout(60_000) });
    } catch (error) {
      const advice = name && error instanceof Error && error.message === unknownModel(service.name);
      if (advice) return { ok: false, message: `${error.message} Type the id ${service.name} uses for it, such as ${service.testModel}.` };
      if (error instanceof ModelError) return { ok: false, message: error.message };
      return { ok: false, message: `${name ? shown : service.name} did not answer within a minute.` };
    }
    const seconds = ((performance.now() - start) / 1000).toFixed(1);
    return {
      ok: true,
      message: `${name ? shown : service.name} answered in ${seconds} seconds.`,
      model: { service: id, modelId: model.id, name: shown },
    };
  }

  return {
    test,
    async list(configured) {
      return listing(configured, await Promise.all(services.map(stateOf)));
    },
    async stream(use, request, options) {
      options.signal.throwIfAborted();
      const service = serviceOf(use.service);
      const state = await stateOf(service);
      if (!state.ready) throw new ModelError(`${state.needs}. See Models.`);
      const message = await ask(service, findModel(service, use.modelId), use.effort, request, options);
      if (message.stopReason === "length") throw new ModelError("The answer was cut off because it became too long.");
      return message.content.map((block) => (block.type === "text" ? block.text : "")).join("");
    },
  };
}
