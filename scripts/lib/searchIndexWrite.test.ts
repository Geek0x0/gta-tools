import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { writeSearchIndex } from "./searchIndexWrite.ts";

const dirs: string[] = [];
afterEach(async () => { await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true }))); });
describe("writeSearchIndex", () => {
  it("writes generated index and stable manifest hash in a temporary root", async () => {
    const root = await mkdtemp(join(tmpdir(), "search-index-")); dirs.push(root);
    await mkdir(join(root, "public/data"), { recursive: true });
    await mkdir(join(root, "scripts/spec"), { recursive: true });
    for (const name of ["places", "catalog", "vehicles", "weapons", "animals", "cheats"]) {
      const values = name === "places" ? { snapshot: "s", groups: [], points: [] } : name === "catalog" ? { clothing: [], barber: [], tattoos: [] } : { [name]: [] };
      await import("node:fs/promises").then(({ writeFile }) => writeFile(join(root, `public/data/${name}.json`), JSON.stringify(values)));
    }
    await (await import("node:fs/promises")).writeFile(join(root, "scripts/spec/asset-manifest.json"), JSON.stringify({ data: {} }));
    const first = await writeSearchIndex(root);
    const body = await readFile(join(root, "public/data/search-index.json"), "utf8");
    const manifest = JSON.parse(await readFile(join(root, "scripts/spec/asset-manifest.json"), "utf8"));
    expect(first.docs).toBe(0);
    expect(manifest.data["search-index.json"]).toBe(createHash("sha256").update(body).digest("hex"));
    expect(await writeSearchIndex(root)).toEqual(first);
    expect(await readFile(join(root, "public/data/search-index.json"), "utf8")).toBe(body);
  });
});
