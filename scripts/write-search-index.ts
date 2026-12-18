import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeSearchIndex } from "./lib/searchIndexWrite.ts";
const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const result = await writeSearchIndex(root);
console.log(`search docs ${result.docs}`);
