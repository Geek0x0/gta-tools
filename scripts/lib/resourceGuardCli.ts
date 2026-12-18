import { join } from "node:path";
import { checkResources, parseGitBlobSize, type ResourceFile } from "./resourceGuard.ts";

export type CliIo = { log: (msg: string) => void; error: (msg: string) => void };

export function runResourceGuard(args: {
  root: string;
  staged: boolean;
  git: (args: string[]) => string;
  stat: (path: string) => number;
  io: CliIo;
}): number {
  const splitZ = (s: string) => s.split("\0").filter(Boolean);
  try {
    const pathArgs = args.staged
      ? ["diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR"]
      : ["ls-files", "-z"];
    const paths = splitZ(args.git(pathArgs));
    const files: ResourceFile[] = paths.map((path) => {
      let blobSize: string;
      try {
        blobSize = args.git(["cat-file", "-s", `:${path}`]);
      } catch {
        return { path, size: args.stat(join(args.root, path)) };
      }
      const size = parseGitBlobSize(blobSize);
      return { path, size };
    });
    const violations = checkResources(files);
    if (violations.length > 0) {
      for (const violation of violations) args.io.error(violation);
      return 1;
    }

    args.io.log("resources ok");
    return 0;
  } catch (error) {
    args.io.error(`check-resources: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}
