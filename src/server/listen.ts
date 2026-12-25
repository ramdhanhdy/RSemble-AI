import type { Server } from "node:http";
import { config } from "./config.ts";

/** Opens the server to this computer only. */
export function listen(server: Server, port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

/** Opens the server and says where the app is, or why it could not start. Returns whether it started. */
export async function start(server: Server): Promise<boolean> {
  try {
    await listen(server, config.port);
    console.log(`RSemble${config.practice ? " (practice mode)" : ""} is at http://127.0.0.1:${config.port}`);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") throw error;
    console.error(`Port ${config.port} is in use. Set RSEMBLE_PORT to another number and start again.`);
    process.exitCode = 1;
    return false;
  }
}
