import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { removeForbiddenFiles } from "./lib/buildHygiene.ts";
import { BUILD_OUTPUT_ROOT } from "./lib/buildOutput.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const removed = await removeForbiddenFiles(join(root, BUILD_OUTPUT_ROOT));

if (removed.length > 0) {
  for (const file of removed) console.log(`removed ${BUILD_OUTPUT_ROOT}/${file}`);
} else {
  console.log("build output clean");
}
