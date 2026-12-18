import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runVerifyAssets } from "./lib/verifyAssetsCli.ts";
const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
process.exitCode = await runVerifyAssets(root, process.argv.slice(2), console);
