import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildAssetManifest } from "./assetManifest.ts";
import { BUILD_ASSETS_DIR } from "./buildOutput.ts";
import { verifyAssets } from "./verifyAssets.ts";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function put(root: string, rel: string, content: string | Buffer): Promise<void> {
  const file = join(root, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

async function makeFixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "gta-verify-assets-"));
  roots.push(root);
  await put(root, "public/data/places.json", JSON.stringify({ snapshot: "2026-12-16" }));
  await put(
    root,
    "public/data/vehicles.json",
    JSON.stringify({ types: [], typeGroups: [], collectionTypes: [], vehicles: [{ id: "veh1", pic: "veh1.webp" }] }),
  );
  await put(root, "public/data/weapons.json", JSON.stringify({ weapons: [], equipment: [] }));
  await put(root, "public/data/animals.json", JSON.stringify({ animals: [] }));
  await put(
    root,
    "public/data/catalog.json",
    JSON.stringify({ build: "test", clothing: [], barber: [], tattoos: [] }),
  );
  await put(root, "public/img/vehicles/veh1.webp", Buffer.from("car"));
  await put(root, "public/tiles-aerial/0/0/0.jpg", Buffer.from("tile"));
  await put(root, "scripts/spec/clothing-images.json", "{}");
  const manifest = await buildAssetManifest(join(root, "public"));
  await put(root, "scripts/spec/asset-manifest.json", JSON.stringify(manifest));
  return root;
}

async function copyPublicToDist(root: string): Promise<void> {
  const target = join(root, BUILD_ASSETS_DIR);
  await mkdir(target, { recursive: true });
  await cp(join(root, "public"), target, { recursive: true });
}

describe("verifyAssets", () => {
  it("verifies public assets and reports missing files", async () => {
    const root = await makeFixture();
    expect(await verifyAssets(root)).toEqual([]);

    await rm(join(root, "public/img/vehicles/veh1.webp"));
    const errors = await verifyAssets(root);
    expect(errors.some((e) => e.includes("img/"))).toBe(true);
    expect(
      errors.some((e) => e.includes("img/vehicles/veh1.webp: missing (referenced by data/vehicles.json)")),
    ).toBe(true);
  });

  it("requires and verifies the built assets when requested", async () => {
    const root = await makeFixture();
    expect(await verifyAssets(root, { requireDist: true })).toContain(
      `${BUILD_ASSETS_DIR} is missing`,
    );

    await copyPublicToDist(root);
    await put(root, join(BUILD_ASSETS_DIR, "img/vehicles/.source"), "marker\n1\n");
    const errors = await verifyAssets(root, { requireDist: true });
    expect(errors.some((e) => e.includes(`${BUILD_ASSETS_DIR}/img/vehicles/.source`))).toBe(true);
  });

  it("fails when built assets differ from the manifest", async () => {
    const root = await makeFixture();
    await copyPublicToDist(root);
    await put(
      root,
      join(BUILD_ASSETS_DIR, "data/vehicles.json"),
      JSON.stringify({ types: [], typeGroups: [], collectionTypes: [], vehicles: [] }),
    );
    await put(root, join(BUILD_ASSETS_DIR, "img/vehicles/veh1.webp"), Buffer.from("changed car"));
    const errors = await verifyAssets(root, { requireDist: true });
    expect(errors.some((e) => e.includes("data/vehicles.json"))).toBe(true);
    expect(errors.some((e) => e.includes("img/vehicles"))).toBe(true);
  });
});
