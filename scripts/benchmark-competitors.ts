import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeBenchmarkReport } from "./lib/benchmarkReport.ts";
const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const result = writeBenchmarkReport(root);
if (result.warning) console.error("warn: " + result.warning);
console.log(`wrote ${result.path} (places ${result.placesSnapshot}, progress ${result.progressSnapshot}, collected ${result.collectedAt})`);
