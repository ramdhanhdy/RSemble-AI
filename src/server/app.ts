import { Hono } from "hono";
import type { Settings } from "../shared/types.ts";
import { LiveWork } from "./live.ts";
import type { ModelGateway } from "./models/gateway.ts";
import { runRoutes } from "./routes/runs.ts";
import { setRoutes } from "./routes/sets.ts";
import { settingsRoutes } from "./routes/settings.ts";
import { openStore } from "./store.ts";
import { UserError } from "./user-error.ts";

export interface AppOptions {
  gateway: ModelGateway;
  defaults: Settings;
  dataFolder: string;
  practice: boolean;
}

const OUR_NAMES = new Set(["127.0.0.1", "localhost"]);
const isOurs = (address: string) => URL.canParse(address) && OUR_NAMES.has(new URL(address).hostname);

export function createApp({ gateway, defaults, dataFolder, practice }: AppOptions): Hono {
  const tools = { gateway, store: openStore(dataFolder, defaults), live: new LiveWork() };
  const app = new Hono();

  // Without this, any website open in the browser could start runs or read history.
  app.use(async (c, next) => {
    const origin = c.req.header("origin");
    if (!isOurs(`http://${c.req.header("host")}`) || (origin !== undefined && !isOurs(origin))) {
      return c.json({ error: "RSemble answers only to this computer." }, 403);
    }
    return next();
  });

  app.route("/api", runRoutes(tools));
  app.route("/api", setRoutes(tools));
  app.route("/api", settingsRoutes(tools, practice));
  app.all("/api/*", (c) => c.json({ error: "This address does not exist." }, 404));

  app.onError((error, c) => {
    if (error instanceof UserError) return c.json({ error: error.message }, error.status);
    console.error(error);
    return c.json({ error: "RSemble ran into a problem. The terminal has the details." }, 500);
  });
  return app;
}
