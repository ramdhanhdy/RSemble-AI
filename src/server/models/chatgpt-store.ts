// Keeps the ChatGPT sign-in in one file under the data folder.
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type { Credential, CredentialStore } from "@earendil-works/pi-ai";
import { readJson, writeJson } from "../files.ts";

interface Stored {
  /** Identifies this installation to OpenAI. */
  deviceId: string;
  credential?: Credential;
}

export interface ChatGptStore extends CredentialStore {
  deviceId(): string;
}

export const CHATGPT_PROVIDER = "openai";

export function createChatGptStore(dataFolder: string): ChatGptStore {
  const file = join(dataFolder, "chatgpt.json");
  // Read from disk every time, because the sign-in happens in another process.
  const load = () => readJson<Stored>(file) ?? { deviceId: randomUUID() };
  let queue: Promise<unknown> = Promise.resolve();

  const read = async (provider: string) => (provider === CHATGPT_PROVIDER ? load().credential : undefined);

  function change(provider: string, next: (current: Credential | undefined) => Promise<Credential | undefined>) {
    const turn = queue.then(async () => {
      if (provider !== CHATGPT_PROVIDER) return undefined;
      const credential = await next(load().credential);
      const { deviceId } = load();
      writeJson(file, { deviceId, credential });
      return credential;
    });
    queue = turn.catch(() => undefined);
    return turn;
  }

  return {
    deviceId() {
      const stored = load();
      writeJson(file, stored);
      return stored.deviceId;
    },
    read,
    async list() {
      const credential = await read(CHATGPT_PROVIDER);
      return credential ? [{ providerId: CHATGPT_PROVIDER, type: credential.type }] : [];
    },
    modify: (provider, update) => change(provider, async (current) => (await update(current)) ?? current),
    async delete(provider) {
      await change(provider, async () => undefined);
    },
  };
}
