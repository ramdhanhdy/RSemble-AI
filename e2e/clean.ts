// Every round of interface checks starts with an empty history.
import { rmSync } from "node:fs";

rmSync(".runtime/ui-data", { recursive: true, force: true });
