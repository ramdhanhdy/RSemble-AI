// `npm start`: serves the built interface and the API.
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { getRequestListener } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { config } from "./config.ts";
import { createConfiguredApp } from "./create.ts";
import { start } from "./listen.ts";

if (existsSync(config.builtInterface)) {
  const app = createConfiguredApp();
  app.use(serveStatic({ root: config.builtInterface }));
  await start(createServer(getRequestListener(app.fetch)));
} else {
  console.error("The interface is not built yet. Run npm run build first.");
  process.exitCode = 1;
}
