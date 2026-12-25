import type { Hono } from "hono";
import { createApp } from "./app.ts";
import { config } from "./config.ts";
import { practiceDefaults, realDefaults } from "./models/defaults.ts";
import { createPracticeGateway } from "./models/practice.ts";
import { createRealGateway } from "./models/real.ts";

export function createConfiguredApp(): Hono {
  const { practice, dataFolder, envFile } = config;
  return createApp({
    practice,
    dataFolder,
    gateway: practice ? createPracticeGateway() : createRealGateway({ envFile, dataFolder }),
    defaults: practice ? practiceDefaults() : realDefaults(),
  });
}
