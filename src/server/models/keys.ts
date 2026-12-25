import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const KEY_NAMES = ["OPENROUTER_API_KEY", "UMANS_API_KEY", "GEMINI_API_KEY"] as const;
export type KeyName = (typeof KEY_NAMES)[number];
export type Keys = Partial<Record<KeyName, string>>;

/** Reads the key file afresh, so a key added while the app runs is found. */
export function readKeys(file: string): Keys {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
  const values = parseEnv(text);
  const keys: Keys = {};
  for (const name of KEY_NAMES) if (values[name]?.trim()) keys[name] = values[name].trim();
  return keys;
}
