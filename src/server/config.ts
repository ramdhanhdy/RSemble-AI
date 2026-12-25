import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const practice = process.env.RSEMBLE_FAKE === "1";
const data = resolve(process.env.RSEMBLE_DATA ?? join(root, "data"));

export const config = {
  practice,
  /** Practice runs are kept apart, so they never mix with real history. */
  dataFolder: practice ? join(data, "practice") : data,
  envFile: join(root, ".env"),
  builtInterface: join(root, "dist"),
  /** This computer only. */
  host: "127.0.0.1",
  port: Number(process.env.RSEMBLE_PORT ?? 4310),
};
