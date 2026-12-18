import { readdir, rm } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const FORBIDDEN = new Set([".dev.vars", ".source"]);

export async function removeForbiddenFiles(root: string): Promise<string[]> {
  const removed: string[] = [];

  async function walk(dir: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return;
      throw err;
    }
    for (const entry of entries) {
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(abs);
      } else if (entry.isFile() && FORBIDDEN.has(entry.name)) {
        await rm(abs, { force: true });
        removed.push(relative(root, abs).split(sep).join("/"));
      }
    }
  }

  await walk(root);
  return removed.sort();
}
