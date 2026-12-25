// `npm run dev`: the same server, with the interface updated as its source changes.
import { createServer } from "node:http";
import { getRequestListener } from "@hono/node-server";
import { createServer as createVite } from "vite";
import { createConfiguredApp } from "./create.ts";
import { start } from "./listen.ts";

const api = getRequestListener(createConfiguredApp().fetch);
const server = createServer((request, response) => {
  if (request.url?.startsWith("/api/")) void api(request, response);
  else vite.middlewares(request, response);
});
const vite = await createVite({ configFile: "vite.config.ts", server: { middlewareMode: { server }, ws: { server } } });

if (!(await start(server))) await vite.close();
