import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { writeSearchIndex } from "./searchIndexWrite.ts";

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("writeSearchIndex", () => {
  it("writes generated index and stable manifest hash in a temporary root", async () => {
    const root = await mkdtemp(join(tmpdir(), "search-index-"));
    dirs.push(root);
    await mkdir(join(root, "public/data"), { recursive: true });
    await mkdir(join(root, "scripts/spec"), { recursive: true });
    for (const name of ["places", "catalog", "vehicles", "weapons", "animals", "cheats"]) {
      const values = name === "places"
        ? { snapshot: "s", groups: [], points: [] }
        : name === "catalog"
        ? { clothing: [], barber: [], tattoos: [] }
        : { [name]: [] };
      await writeFile(join(root, `public/data/${name}.json`), JSON.stringify(values));
    }
    await writeFile(join(root, "scripts/spec/asset-manifest.json"), JSON.stringify({ data: {} }));

    const first = await writeSearchIndex(root);
    const body = await readFile(join(root, "public/data/search-index.json"), "utf8");
    const manifestRaw = await readFile(join(root, "scripts/spec/asset-manifest.json"), "utf8");
    expect(manifestRaw.endsWith("\n")).toBe(true);
    const manifest = JSON.parse(manifestRaw);
    expect(first.docs).toBe(0);
    expect(manifest.data["search-index.json"]).toBe(createHash("sha256").update(body).digest("hex"));
    expect(await writeSearchIndex(root)).toEqual(first);
    expect(await readFile(join(root, "public/data/search-index.json"), "utf8")).toBe(body);
  });
});
