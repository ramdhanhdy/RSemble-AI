import { defineConfig } from "@playwright/test";

const port = 4391;

export default defineConfig({
  testDir: "e2e",
  outputDir: ".runtime/test-results",
  // One server in practice mode with one history, so the checks take turns.
  workers: 1,
  timeout: 60_000,
  // A practice run takes several seconds, so its progress can be watched.
  expect: { timeout: 15_000 },
  use: { baseURL: `http://127.0.0.1:${port}`, channel: "chrome", trace: "retain-on-failure" },
  webServer: {
    command: "node e2e/clean.ts && npm run build && npm start",
    url: `http://127.0.0.1:${port}/api/settings`,
    env: { RSEMBLE_FAKE: "1", RSEMBLE_DATA: ".runtime/ui-data", RSEMBLE_PORT: String(port) },
    reuseExistingServer: false,
  },
});
