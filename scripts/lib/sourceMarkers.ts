import { isAbsolute, join, relative, resolve, sep } from "node:path";

export function markerPath(cacheDir: string, publicRoot: string, targetDir: string): string {
  const rel = relative(resolve(publicRoot), resolve(targetDir));
  if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error(`marker target escapes public root: ${targetDir}`);
  }
  return join(cacheDir, "source-markers", `${rel}.source`);
}

export function markerContent(sha: string, count: number): string {
  return `${sha}\n${count}\n`;
}
