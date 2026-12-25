// Signs in to a ChatGPT plan through the browser and stores the token under data/.
import { createInterface } from "node:readline/promises";
import { createModels } from "@earendil-works/pi-ai/models";
import { openaiProvider } from "@earendil-works/pi-ai/providers/openai";
import { config } from "./config.ts";
import { CHATGPT_PROVIDER, createChatGptStore } from "./models/chatgpt-store.ts";

const store = createChatGptStore(config.dataFolder);
const models = createModels({ credentials: store });
models.setProvider(openaiProvider());

const terminal = createInterface({ input: process.stdin, output: process.stdout });
const stop = new AbortController();
terminal.on("SIGINT", () => stop.abort());

try {
  await models.login(
    CHATGPT_PROVIDER,
    "oauth",
    {
      signal: stop.signal,
      prompt: ({ message, signal }) => terminal.question(`${message}\n> `, { signal: signal ?? stop.signal }),
      notify(event) {
        if (event.type === "auth_url") console.log(`Open this address in your browser and sign in:\n\n${event.url}\n`);
        else if (event.type === "device_code") console.log(`Enter the code ${event.userCode} at ${event.verificationUri}`);
        else console.log(event.message);
      },
    },
    { getDeviceId: () => store.deviceId(), agentName: "RSemble" },
  );
  console.log("\nSigned in. Open Models in RSemble and press Test next to ChatGPT plan.");
} catch (error) {
  console.error(`\nThe sign-in did not finish: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  terminal.close();
}
