import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyAssets } from "./lib/verifyAssets.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = await verifyAssets(root, {
  requireDist: process.argv.includes("--require-dist"),
});

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}

console.log("assets verified");
