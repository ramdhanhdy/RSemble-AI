// Everything the app remembers, as JSON files. Files are read once at the start and written on every change.
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { QuestionSet, Run, SetRun, Settings } from "../shared/types.ts";
import { readJson, writeJson } from "./files.ts";

export class Folder<T extends { id: string; createdAt: string }> {
  readonly #path: string;
  readonly #items = new Map<string, T>();

  constructor(path: string) {
    this.#path = path;
    if (!existsSync(path)) return;
    for (const name of readdirSync(path).filter((file) => file.endsWith(".json"))) {
      try {
        const item = readJson<T>(join(path, name));
        if (item) this.#items.set(item.id, item);
      } catch {
        console.warn(`Skipped ${join(path, name)}: it is not valid JSON.`);
      }
    }
  }

  get(id: string): T | undefined {
    return this.#items.get(id);
  }

  newestFirst(): T[] {
    return [...this.#items.values()].toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  save(item: T): void {
    writeJson(join(this.#path, `${item.id}.json`), item);
    this.#items.set(item.id, item);
  }

  remove(id: string): void {
    if (this.#items.delete(id)) rmSync(join(this.#path, `${id}.json`), { force: true });
  }
}

export interface Store {
  runs: Folder<Run>;
  sets: Folder<QuestionSet>;
  setRuns: Folder<SetRun>;
  settings: Settings;
  saveSettings(settings: Settings): void;
}

export function openStore(dataFolder: string, defaults: Settings): Store {
  const settingsFile = join(dataFolder, "settings.json");
  return {
    runs: new Folder(join(dataFolder, "runs")),
    sets: new Folder(join(dataFolder, "sets")),
    setRuns: new Folder(join(dataFolder, "set-runs")),
    settings: readJson<Settings>(settingsFile) ?? defaults,
    saveSettings(settings) {
      writeJson(settingsFile, settings);
      this.settings = settings;
    },
  };
}
