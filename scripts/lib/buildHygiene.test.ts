import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { removeForbiddenFiles } from "./buildHygiene.ts";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function makeRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "gta-build-hygiene-"));
  roots.push(root);
  return root;
}

async function put(root: string, rel: string, content: string): Promise<void> {
  const file = join(root, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

describe("buildHygiene", () => {
  it("removes nested .dev.vars and .source while preserving assets", async () => {
    const root = await makeRoot();
    await put(root, "index.html", "<html></html>");
    await put(root, "data/places.json", '{"ok":true}');
    await put(root, "img/vehicles/car.webp", "webp-data");
    await put(root, ".dev.vars", "SECRET=1\n");
    await put(root, "server/.dev.vars", "SECRET=2\n");
    await put(root, "img/vehicles/.source", "sha\n1\n");
    await put(root, "tiles-aerial/.source", "sha\n2\n");

    const removed = await removeForbiddenFiles(root);

    expect(removed).toEqual([".dev.vars", "img/vehicles/.source", "server/.dev.vars", "tiles-aerial/.source"]);
    expect(await exists(join(root, ".dev.vars"))).toBe(false);
    expect(await exists(join(root, "server/.dev.vars"))).toBe(false);
    expect(await exists(join(root, "img/vehicles/.source"))).toBe(false);
    expect(await exists(join(root, "tiles-aerial/.source"))).toBe(false);
    expect(await readFile(join(root, "index.html"), "utf8")).toBe("<html></html>");
    expect(await readFile(join(root, "data/places.json"), "utf8")).toBe('{"ok":true}');
    expect(await readFile(join(root, "img/vehicles/car.webp"), "utf8")).toBe("webp-data");
  });

  it("returns an empty list when the root does not exist", async () => {
    const root = await makeRoot();
    expect(await removeForbiddenFiles(join(root, "missing"))).toEqual([]);
  });
});
