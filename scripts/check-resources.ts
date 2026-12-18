import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkResources, parseGitBlobSize } from "./lib/resourceGuard.ts";
import type { ResourceFile } from "./lib/resourceGuard.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function git(args: string[]): string {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

function splitZ(output: string): string[] {
  return output.split("\0").filter((path) => path.length > 0);
}

function stagedPaths(): string[] {
  return splitZ(git(["diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR"]));
}

function trackedPaths(): string[] {
  return splitZ(git(["ls-files", "-z"]));
}

/** Index blob size, so staged content is measured instead of the working tree. */
function indexSize(path: string): number {
  let stdout: string;
  try {
    stdout = git(["cat-file", "-s", `:${path}`]);
  } catch {
    // Only reachable when the index blob is unavailable; measure what we can.
    return statSync(join(root, path)).size;
  }
  // Fail closed: a malformed size must never silently pass the size check.
  return parseGitBlobSize(stdout);
}

function main(): void {
  // `--staged` checks the index; `--all` (and the default) checks every tracked file.
  const paths = process.argv.includes("--staged") ? stagedPaths() : trackedPaths();
  const files: ResourceFile[] = paths.map((path) => ({ path, size: indexSize(path) }));
  const violations = checkResources(files);

  if (violations.length > 0) {
    for (const violation of violations) console.error(violation);
    process.exit(1);
  }

  console.log("resources ok");
}

try {
  main();
} catch (error) {
  console.error(`check-resources: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
