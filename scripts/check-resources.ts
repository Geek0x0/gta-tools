import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runResourceGuard } from "./lib/resourceGuardCli.ts";
const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const git = (args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
process.exitCode = runResourceGuard({ root, staged: process.argv.includes("--staged"), git, stat: (path) => statSync(path).size, io: console });
