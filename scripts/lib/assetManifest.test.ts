import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildAssetManifest, findSourceMarkers, serializeAssetManifest, validateAssetManifest, validateAssetReferences } from "./assetManifest.ts";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function makeRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "gta-assets-"));
  roots.push(root);
  return root;
}

async function put(root: string, rel: string, content: string | Buffer): Promise<void> {
  const file = join(root, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

const sha = (value: string | Buffer): string => createHash("sha256").update(value).digest("hex");

function expectedAggregate(entries: [string, string][]): string {
  const lines = [...entries]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([path, hash]) => `${path}\0${hash}\n`)
    .join("");
  return sha(lines);
}

async function makeBaseFixture(): Promise<string> {
  const root = await makeRoot();
  await put(root, "data/places.json", JSON.stringify({ snapshot: "2026-12-16" }));
  await put(root, "data/a.json", '{"a":1}');
  await put(root, "img/vehicles/car.webp", Buffer.from("car"));
  await put(root, "img/vehicles/.source", "marker\n1\n");
  await put(root, "tiles-aerial/0/0/0.jpg", Buffer.from("tile"));
  return root;
}

describe("assetManifest", () => {
  it("serializes the manifest with a trailing newline", () => {
    const manifest = {
      version: 1 as const,
      snapshot: "2026-12-16",
      data: { "places.json": "abc" },
      images: {},
      tiles: { count: 0, sha256: "" },
    };
    expect(serializeAssetManifest(manifest)).toBe(`${JSON.stringify(manifest)}\n`);
  });

  it("builds data hashes, image/tile digests, and ignores .source markers", async () => {
    const root = await makeBaseFixture();
    const manifest = await buildAssetManifest(root);

    expect(manifest.version).toBe(1);
    expect(manifest.snapshot).toBe("2026-12-16");
    expect(manifest.data["a.json"]).toBe(sha('{"a":1}'));
    expect(manifest.images.vehicles.count).toBe(1);
    expect(manifest.tiles.count).toBe(1);
    expect(manifest.images.vehicles.sha256).toBe(
      expectedAggregate([["car.webp", sha(Buffer.from("car"))]]),
    );
    expect(manifest.tiles.sha256).toBe(
      expectedAggregate([["0/0/0.jpg", sha(Buffer.from("tile"))]]),
    );
  });

  it("validates matching trees and reports changed/missing/extra files", async () => {
    const root = await makeBaseFixture();
    const manifest = await buildAssetManifest(root);
    expect(await validateAssetManifest(root, manifest)).toEqual([]);

    await put(root, "img/vehicles/car.webp", Buffer.from("changed car"));
    await rm(join(root, "tiles-aerial/0/0/0.jpg"));
    await put(root, "data/extra.json", "{}");

    const errors = await validateAssetManifest(root, manifest);
    expect(errors.some((e) => e.includes("img/vehicles"))).toBe(true);
    expect(errors.some((e) => e.includes("tiles-aerial"))).toBe(true);
    expect(errors.some((e) => e.includes("data/extra.json"))).toBe(true);
  });

  it("checks data-referenced local images including clothing spec mappings", async () => {
    const root = await makeRoot();
    await put(root, "data/vehicles.json", JSON.stringify({
      vehicles: [{ id: "veh1", pic: "veh1.webp" }, { id: "nopic", pic: "" }],
    }));
    await put(root, "data/weapons.json", JSON.stringify({ weapons: [{ id: "wep1" }], equipment: [] }));
    await put(root, "data/animals.json", JSON.stringify({ animals: [{ id: "ani1" }] }));
    await put(
      root,
      "data/catalog.json",
      JSON.stringify({
        build: "test",
        clothing: [
          { id: "c1", en: "Shirt", zh: "衬衫", sec: "s", sub: "tops", v: [{ id: "var1", en: "Red", zh: "", p: null, ch: null }] },
          { id: "c2", en: "Watch", zh: "手表", sec: "s", sub: "watches", v: [{ id: "watch1", en: "Gold", zh: "", p: null, ch: null }] },
        ],
        barber: [
          { id: "bar1", en: "Hair", zh: "", cat: "hairstyle", sub: "s", p: null, ch: null },
          { id: "bar2", en: "Makeup", zh: "", cat: "makeup", sub: "s", p: null, ch: null },
        ],
        tattoos: [
          { id: "tat1", en: "Tattoo", zh: "", part: "p", v: [{ id: "tatvar1", type: null, p: 0 }] },
          { id: "tat2", en: "Missing", zh: "", part: "p", v: [{ id: "0x1E7733B6", type: null, p: 0 }] },
        ],
      }),
    );
    await put(root, "img/vehicles/veh1.webp", Buffer.from("v"));
    await put(root, "img/weapons/wep1.webp", Buffer.from("w"));
    await put(root, "img/animals/ani1.webp", Buffer.from("a"));
    await put(root, "img/clothing/var1.webp", Buffer.from("c"));
    await put(root, "img/watches/watch1.webp", Buffer.from("watch"));
    await put(root, "img/barber/bar1.webp", Buffer.from("b"));
    await put(root, "img/tattoos/tatvar1.webp", Buffer.from("t"));

    const clothingSpec = { Shirt: { Red: "https://example.com/red.webp" } };
    expect(await validateAssetReferences(root, clothingSpec)).toEqual([]);

    await rm(join(root, "img/vehicles/veh1.webp"));
    const errors = await validateAssetReferences(root, clothingSpec);
    expect(errors.some((e) => e.includes("img/vehicles/veh1.webp"))).toBe(true);
    expect(errors.some((e) => e.includes("img/vehicles/nopic.webp"))).toBe(false);
  });

  it("requires every duplicate-en variant and handles nested {J, L} clothing records", async () => {
    const root = await makeRoot();
    await put(
      root,
      "data/vehicles.json",
      JSON.stringify({ types: [], typeGroups: [], collectionTypes: [], vehicles: [] }),
    );
    await put(root, "data/weapons.json", JSON.stringify({ weapons: [], equipment: [] }));
    await put(root, "data/animals.json", JSON.stringify({ animals: [] }));
    await put(
      root,
      "data/catalog.json",
      JSON.stringify({
        build: "test",
        clothing: [
          {
            id: "dup1",
            en: "Dup Shirt",
            zh: "",
            sec: "s",
            sub: "tops",
            v: [
              { id: "varL", en: "Shared", zh: "", p: null, ch: "L" },
              { id: "varJ", en: "Shared", zh: "", p: null, ch: "J" },
            ],
          },
          {
            id: "dup2",
            en: "Dup Shirt",
            zh: "",
            sec: "s",
            sub: "tops",
            v: [{ id: "varOther", en: "Other", zh: "", p: null, ch: "J" }],
          },
        ],
        barber: [],
        tattoos: [],
      }),
    );
    await put(root, "img/clothing/varL.webp", Buffer.from("l"));
    await put(root, "img/clothing/varJ.webp", Buffer.from("j"));
    await put(root, "img/clothing/varOther.webp", Buffer.from("other"));

    const clothingSpec = {
      "Dup Shirt": {
        Shared: { J: "https://example.com/j.webp", L: "https://example.com/l.webp" },
        Other: "https://example.com/other.webp",
      },
    };
    expect(await validateAssetReferences(root, clothingSpec)).toEqual([]);

    await rm(join(root, "img/clothing/varL.webp"));
    let errors = await validateAssetReferences(root, clothingSpec);
    expect(errors.some((e) => e.includes("img/clothing/varL.webp"))).toBe(true);
    expect(errors.some((e) => e.includes("not found"))).toBe(false);

    await put(root, "img/clothing/varL.webp", Buffer.from("l"));
    await rm(join(root, "img/clothing/varJ.webp"));
    errors = await validateAssetReferences(root, clothingSpec);
    expect(errors.some((e) => e.includes("img/clothing/varJ.webp"))).toBe(true);
    expect(errors.some((e) => e.includes("not found"))).toBe(false);

    errors = await validateAssetReferences(root, {
      "Dup Shirt": { Missing: "https://example.com/missing.webp" },
    });
    expect(errors.some((e) => e.includes('clothing spec variant "Dup Shirt" / "Missing" not found'))).toBe(true);
  });

  it("finds .source markers recursively", async () => {
    const root = await makeBaseFixture();
    expect(await findSourceMarkers(root)).toContain("img/vehicles/.source");
  });
});
