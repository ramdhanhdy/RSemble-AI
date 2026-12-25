// Fails when the app outgrows the limits in docs/SPEC.md.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const MAX_TOTAL_LINES = 4600;
const MAX_FILE_LINES = 300;
const MAX_DEPENDENCIES = 12;

const problems: string[] = [];

function measure(folder: string): number {
  let total = 0;
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const lines = readFileSync(path, "utf8").trimEnd().split("\n").length;
    if (lines > MAX_FILE_LINES) problems.push(`${path} has ${lines} lines, the limit is ${MAX_FILE_LINES}`);
    total += lines;
  }
  return total;
}

const app = measure("src");
const support = ["tests", "e2e", "scripts"].map(measure).reduce((sum, lines) => sum + lines, 0);
const manifest = JSON.parse(readFileSync("package.json", "utf8")) as { dependencies: Record<string, string> };
const dependencies = Object.keys(manifest.dependencies).length;

if (app > MAX_TOTAL_LINES) problems.push(`src has ${app} lines, the limit is ${MAX_TOTAL_LINES}`);
if (dependencies > MAX_DEPENDENCIES) problems.push(`${dependencies} runtime dependencies, the limit is ${MAX_DEPENDENCIES}`);

console.log(`App source: ${app} of ${MAX_TOTAL_LINES} lines. Tests and scripts: ${support} lines.`);
console.log(`Runtime dependencies: ${dependencies} of ${MAX_DEPENDENCIES}.`);
for (const problem of problems) console.error(`Too big: ${problem}`);
process.exitCode = problems.length > 0 ? 1 : 0;
