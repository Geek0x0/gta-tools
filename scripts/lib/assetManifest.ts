import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { BARBER_IMAGE_CATS, TATTOO_IMAGE_MISSING } from "../../src/lib/catalogImages.ts";

export interface AssetDigest {
  count: number;
  sha256: string;
}

export interface AssetManifest {
  version: 1;
  snapshot: string;
  data: Record<string, string>;
  images: Record<string, AssetDigest>;
  tiles: AssetDigest;
}

export function serializeAssetManifest(manifest: AssetManifest): string {
  return `${JSON.stringify(manifest)}\n`;
}

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

function sha256(value: string | Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}

function isEnoent(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "ENOENT"
  );
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function hashFile(path: string): Promise<string> {
  return sha256(await readFile(path));
}

async function collectFiles(dir: string, base = dir): Promise<{ rel: string; abs: string }[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: { rel: string; abs: string }[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(abs, base)));
    } else if (entry.isFile()) {
      files.push({ rel: toPosix(relative(base, abs)), abs });
    }
  }
  return files;
}

async function directoryDigest(dir: string): Promise<AssetDigest> {
  let files: { rel: string; abs: string }[];
  try {
    files = await collectFiles(dir);
  } catch (err) {
    if (isEnoent(err)) return { count: 0, sha256: sha256("") };
    throw err;
  }
  const entries = await Promise.all(
    files.map(async (file) => ({ path: file.rel, hash: await hashFile(file.abs) })),
  );
  entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const hash = createHash("sha256");
  for (const entry of entries) {
    hash.update(`${entry.path}\0${entry.hash}\n`);
  }
  return { count: entries.length, sha256: hash.digest("hex") };
}

async function collectDataHashes(assetRoot: string): Promise<Record<string, string>> {
  const dir = join(assetRoot, "data");
  const entries = await readdir(dir, { withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith(".") && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort();
  const pairs = await Promise.all(
    names.map(async (name) => [name, await hashFile(join(dir, name))] as const),
  );
  return Object.fromEntries(pairs);
}

async function readSnapshot(assetRoot: string): Promise<string> {
  const raw = await readFile(join(assetRoot, "data", "places.json"), "utf8");
  const parsed = JSON.parse(raw) as { snapshot?: unknown } | null;
  if (!parsed || typeof parsed.snapshot !== "string") {
    throw new Error("missing snapshot");
  }
  return parsed.snapshot;
}

async function collectImages(assetRoot: string): Promise<Record<string, AssetDigest>> {
  const dir = join(assetRoot, "img");
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (isEnoent(err)) return {};
    throw err;
  }
  const dirs = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .sort();
  const pairs = await Promise.all(
    dirs.map(async (name) => [name, await directoryDigest(join(dir, name))] as const),
  );
  return Object.fromEntries(pairs);
}

export async function buildAssetManifest(assetRoot: string): Promise<AssetManifest> {
  const [data, snapshot, images, tiles] = await Promise.all([
    collectDataHashes(assetRoot),
    readSnapshot(assetRoot),
    collectImages(assetRoot),
    directoryDigest(join(assetRoot, "tiles-aerial")),
  ]);
  return { version: 1, snapshot, data, images, tiles };
}

export async function validateAssetManifest(
  assetRoot: string,
  manifest: AssetManifest,
): Promise<string[]> {
  const errors: string[] = [];
  if (manifest.version !== 1) {
    errors.push(`manifest.version: expected 1, got ${String(manifest.version)}`);
  }

  let actualData: Record<string, string>;
  try {
    actualData = await collectDataHashes(assetRoot);
  } catch (err) {
    if (isEnoent(err)) actualData = {};
    else throw err;
  }
  const dataKeys = new Set([...Object.keys(manifest.data), ...Object.keys(actualData)]);
  for (const name of [...dataKeys].sort()) {
    const expected = manifest.data[name];
    const actual = actualData[name];
    if (expected === undefined) {
      errors.push(`data/${name}: unexpected file`);
    } else if (actual === undefined) {
      errors.push(`data/${name}: missing file`);
    } else if (actual !== expected) {
      errors.push(`data/${name}: sha256 mismatch`);
    }
  }

  let actualSnapshot: string | undefined;
  try {
    actualSnapshot = await readSnapshot(assetRoot);
  } catch (err) {
    if (isEnoent(err)) {
      if (!Object.hasOwn(manifest.data, "places.json")) {
        errors.push("data/places.json: missing file");
      }
    } else {
      errors.push(`data/places.json: ${errorMessage(err)}`);
    }
  }
  if (actualSnapshot !== undefined && actualSnapshot !== manifest.snapshot) {
    errors.push(
      `data/places.json: snapshot mismatch (expected ${manifest.snapshot}, got ${actualSnapshot})`,
    );
  }

  let actualImages: Record<string, AssetDigest>;
  try {
    actualImages = await collectImages(assetRoot);
  } catch (err) {
    if (isEnoent(err)) actualImages = {};
    else throw err;
  }
  const imageDirs = new Set([...Object.keys(manifest.images), ...Object.keys(actualImages)]);
  for (const dir of [...imageDirs].sort()) {
    const expected = manifest.images[dir];
    const actual = actualImages[dir];
    if (expected === undefined) {
      errors.push(`img/${dir}: unexpected directory`);
      continue;
    }
    if (actual === undefined) {
      errors.push(`img/${dir}: missing directory`);
      continue;
    }
    if (actual.count !== expected.count) {
      errors.push(
        `img/${dir}: file count mismatch (expected ${expected.count}, got ${actual.count})`,
      );
    }
    if (actual.sha256 !== expected.sha256) {
      errors.push(`img/${dir}: sha256 mismatch`);
    }
  }

  const actualTiles = await directoryDigest(join(assetRoot, "tiles-aerial"));
  if (manifest.tiles.count !== actualTiles.count) {
    errors.push(
      `tiles-aerial: file count mismatch (expected ${manifest.tiles.count}, got ${actualTiles.count})`,
    );
  }
  if (manifest.tiles.sha256 !== actualTiles.sha256) {
    errors.push("tiles-aerial: sha256 mismatch");
  }

  return errors;
}

function prop(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null) return undefined;
  return (value as Record<string, unknown>)[key];
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringProp(value: unknown, key: string): string | null {
  const v = prop(value, key);
  return typeof v === "string" ? v : null;
}

async function readDataFile(
  assetRoot: string,
  name: string,
  errors: string[],
): Promise<unknown | null> {
  try {
    const raw = await readFile(join(assetRoot, "data", name), "utf8");
    return JSON.parse(raw) as unknown;
  } catch (err) {
    errors.push(`data/${name}: ${errorMessage(err)}`);
    return null;
  }
}

async function isMissingFile(assetRoot: string, rel: string): Promise<boolean> {
  try {
    const info = await stat(join(assetRoot, rel));
    return !info.isFile();
  } catch {
    return true;
  }
}

export async function validateAssetReferences(
  assetRoot: string,
  clothingImages: Record<string, Record<string, string | Record<string, string>>>,
): Promise<string[]> {
  const errors: string[] = [];
  const required = new Map<string, string>();
  const requireImage = (rel: string, reason: string): void => {
    if (!required.has(rel)) required.set(rel, reason);
  };

  const vehicles = await readDataFile(assetRoot, "vehicles.json", errors);
  if (vehicles !== null) {
    for (const item of asArray(prop(vehicles, "vehicles"))) {
      const pic = stringProp(item, "pic");
      if (pic) requireImage(`img/vehicles/${pic}`, "data/vehicles.json");
    }
  }

  const weapons = await readDataFile(assetRoot, "weapons.json", errors);
  if (weapons !== null) {
    for (const item of asArray(prop(weapons, "weapons"))) {
      const id = stringProp(item, "id");
      if (id) requireImage(`img/weapons/${id}.webp`, "data/weapons.json");
    }
  }

  const animals = await readDataFile(assetRoot, "animals.json", errors);
  if (animals !== null) {
    for (const item of asArray(prop(animals, "animals"))) {
      const id = stringProp(item, "id");
      if (id) requireImage(`img/animals/${id}.webp`, "data/animals.json");
    }
  }

  const catalog = await readDataFile(assetRoot, "catalog.json", errors);
  if (catalog !== null) {
    const clothing = asArray(prop(catalog, "clothing"));
    const barber = asArray(prop(catalog, "barber"));
    const tattoos = asArray(prop(catalog, "tattoos"));

    for (const item of clothing) {
      if (stringProp(item, "sub") !== "watches") continue;
      for (const variant of asArray(prop(item, "v"))) {
        const id = stringProp(variant, "id");
        if (id) requireImage(`img/watches/${id}.webp`, "data/catalog.json (watches)");
      }
    }

    for (const item of barber) {
      const cat = stringProp(item, "cat");
      if (!cat || !BARBER_IMAGE_CATS.has(cat)) continue;
      const id = stringProp(item, "id");
      if (id) requireImage(`img/barber/${id}.webp`, "data/catalog.json (barber)");
    }

    for (const item of tattoos) {
      for (const variant of asArray(prop(item, "v"))) {
        const id = stringProp(variant, "id");
        if (id && !TATTOO_IMAGE_MISSING.has(id)) {
          requireImage(`img/tattoos/${id}.webp`, "data/catalog.json (tattoos)");
        }
      }
    }

    const clothingByName = new Map<string, unknown[]>();
    for (const item of clothing) {
      const en = stringProp(item, "en");
      if (en === null) continue;
      const matches = clothingByName.get(en);
      if (matches) matches.push(item);
      else clothingByName.set(en, [item]);
    }
    for (const [itemEn, variants] of Object.entries(clothingImages)) {
      const items = clothingByName.get(itemEn);
      if (!items || items.length === 0) {
        errors.push(`data/catalog.json: clothing spec item "${itemEn}" not found`);
        continue;
      }
      if (typeof variants !== "object" || variants === null) continue;
      for (const variantEn of Object.keys(variants)) {
        const matches: unknown[] = [];
        for (const item of items) {
          for (const variant of asArray(prop(item, "v"))) {
            if (stringProp(variant, "en") === variantEn) matches.push(variant);
          }
        }
        if (matches.length === 0) {
          errors.push(
            `data/catalog.json: clothing spec variant "${itemEn}" / "${variantEn}" not found`,
          );
          continue;
        }
        for (const variant of matches) {
          const id = stringProp(variant, "id");
          if (id) {
            requireImage(
              `img/clothing/${id}.webp`,
              `data/catalog.json (clothing ${itemEn} / ${variantEn})`,
            );
          }
        }
      }
    }
  }

  const entries = [...required.entries()];
  for (let i = 0; i < entries.length; i += 64) {
    const batch = entries.slice(i, i + 64);
    const missing = await Promise.all(batch.map(([rel]) => isMissingFile(assetRoot, rel)));
    for (let j = 0; j < batch.length; j++) {
      if (!missing[j]) continue;
      const [rel, reason] = batch[j];
      errors.push(`${rel}: missing (referenced by ${reason})`);
    }
  }

  return errors;
}

export async function findSourceMarkers(root: string): Promise<string[]> {
  const markers: string[] = [];

  async function walk(dir: string, base: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch (err) {
      if (isEnoent(err)) return;
      throw err;
    }
    for (const entry of entries) {
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(abs, base);
      } else if (entry.isFile() && entry.name === ".source") {
        markers.push(toPosix(relative(base, abs)));
      }
    }
  }

  await walk(root, root);
  return markers.sort();
}
