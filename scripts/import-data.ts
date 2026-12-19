import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "fflate";
import sharp from "sharp";
import type { BarberItem, ClothingItem, TattooItem } from "../src/data/types.ts";
import { BARBER_IMAGE_CATS } from "../src/lib/catalogImages.ts";
import {
  AERIAL_HEIGHT,
  AERIAL_LEFT_PAD,
  AERIAL_MAX_ZOOM,
  AERIAL_SOURCE_WIDTH,
  AERIAL_TILE,
  AERIAL_WIDTH,
  tileGrid,
} from "./lib/aerial.ts";
import { buildAnimals } from "./lib/animals.ts";
import type { RawAnimal } from "./lib/animals.ts";
import { buildAssetManifest, serializeAssetManifest } from "./lib/assetManifest.ts";
import { buildCatalog } from "./lib/catalog.ts";
import type { CatalogTaxonomy } from "./lib/catalog.ts";
import { buildCheats } from "./lib/cheats.ts";
import type { RawCheat } from "./lib/cheats.ts";
import { parseCsv } from "./lib/csv.ts";
import { buildGangs } from "./lib/gangs.ts";
import type { GangsSpec, RawGangOp } from "./lib/gangs.ts";
import { buildPlaces, nearestAreaFinder } from "./lib/places.ts";
import type { LandmarkCategory, Locale, PlacesSpec, RawDatasetCategory } from "./lib/places.ts";
import { buildProgressIndex } from "./lib/progressIndex.ts";
import { buildSearchIndex } from "./lib/searchIndex.ts";
import { readSnapshotArchive } from "./lib/snapshot.ts";
import type { SnapshotArchive } from "./lib/snapshot.ts";
import { buildRegions, buildStory } from "./lib/story.ts";
import type { RawObjective, RawRecap, RawRegion, RawStoryMission } from "./lib/story.ts";
import { buildStores } from "./lib/stores.ts";
import type { RawShop, StoresSpec } from "./lib/stores.ts";
import { mergeSwatches } from "./lib/swatch.ts";
import type { BarberSwatch, SwatchItem } from "./lib/swatch.ts";
import { markerContent, markerPath } from "./lib/sourceMarkers.ts";
import { buildTextDict } from "./lib/text.ts";
import { importArgs, preflightImport } from "./lib/importPreflight.ts";
import { buildWeapons } from "./lib/vehicles.ts";
import type { RawEquipment, RawWeapon } from "./lib/vehicles.ts";
import { readWeaponAcquisition } from "./lib/weaponAcquisition.ts";
import {
  buildViceAtlasVehicles,
  importViceAtlasPhotos,
} from "./lib/viceAtlas.ts";
import type { ViceAtlasSnapshot } from "./lib/viceAtlas.ts";

interface CuratedVehicleLocation {
  key: string;
  name: string;
  nameZh: string;
  x: number;
  y: number;
  desc?: string;
  source?: string;
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = join(root, ".cache");

const LP = "https://leonidapedia.wiki/media/downloads";
const ZIPS = {
  shops: {
    url: `${LP}/data/shops-b8ec78b6ce.zip`,
    sha256: "b8ec78b6ce84f5d9e94182e63726237142c58f3c347e6b4164c066ce1eaf20af",
  },
  menus: {
    url: `${LP}/data/menus-721b98c3ca.zip`,
    sha256: "721b98c3cab859459f05f1eb267a50c4db41e49b373307fa71c44860d5b598c4",
  },
  textEn: {
    url: `${LP}/data/text-en-us-5c7df93fa1.zip`,
    sha256: "5c7df93fa176a9f31b52636d02af84424d52a7b95c53ab40a03d803c7516dd2f",
  },
  textZh: {
    url: `${LP}/data/text-zh-hans-39d7943af0.zip`,
    sha256: "39d7943af0e0b4a4bacb3192f77b879d2a83d9f0264f09e1da7c2d9ada1b9446",
  },
  animals: {
    url: `${LP}/data/animals-8f0fb2bc5b.zip`,
    sha256: "8f0fb2bc5b0d602242171e1f8831e21eb60f95f71cc0e88567d0a94dc8bc5863",
  },
  weapons: {
    url: `${LP}/data/weapons-936a50c45f.zip`,
    sha256: "936a50c45f14d0be067519897f10a56f9e5e7153e17c8c4d95ed959279ab3db5",
  },
  story: {
    url: `${LP}/data/story-3939d3ea81.zip`,
    sha256: "3939d3ea81fb6394eec142d392daae31b15001ff9adf92af3eb1ef81b594dd30",
  },
  mapLayers: {
    url: `${LP}/data/map-layers-0121494c38.zip`,
    sha256: "0121494c38fd858e04136d9d92e13336032de66bc0a2feda6bf9e1a05ad56894",
  },
  weaponImages: {
    url: `${LP}/images/images-weapons-914068a7b8.zip`,
    sha256: "1fb1470fa99771fa5fafc56822982ee51e453e4933b01f66d91e2a31cf5eb49f",
  },
  aerial: {
    url: "https://leonidapedia.wiki/media/map-aerial/poster/leonida-aerial-1.5m.jpg",
    sha256: "97124d9eba51973c03a0a63e208191861048b5f91b7316ae15b551e3f84fad4c",
  },
  animalImages: {
    url: `${LP}/images/images-animals-9fb340c6b9.zip`,
    sha256: "acf7c2dfb1903067115694a54e003e9fb960d029bb84b2c413f58cff463964f9",
  },
};
const VIDATA_COMMIT = "83e3ab27f58fd6afef54bd1ba0d0a09052468b33";
const VIDATA_SHA256 = "8f392a31889958d3460130c609a52ef3c5c9e737f71d5eeb73b9829efd6198a9";
const VIDATA_SWATCHES_SHA256 = "e91e67acce96a8566480396cb4d3e528a54d995455a9da04d02ea9bcabdd4bf3";
const LEONIDA_COMMIT = "ed1b8df860bed5a3e3e9824f7b48ff8253969fba";
const LEONIDA_BASE = `https://raw.githubusercontent.com/clientswebynite-blip/gta6-leonida-data/${LEONIDA_COMMIT}/data`;

async function cached(url: string, relPath = basename(url)): Promise<Buffer> {
  const file = resolve(cacheDir, relPath);
  if (!file.startsWith(cacheDir + sep)) throw new Error(`cache path escapes cacheDir: ${relPath}`);
  if (!existsSync(file)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`GET ${url}: ${res.status}`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
  return readFile(file);
}

function cachedLeonida(rel: string): Promise<Buffer> {
  return cached(`${LEONIDA_BASE}/${rel}`, join(`leonida-${LEONIDA_COMMIT}`, rel));
}

async function cachedZip(z: { url: string; sha256: string }): Promise<Buffer> {
  const buf = await cached(z.url);
  const sum = createHash("sha256").update(buf).digest("hex");
  if (sum !== z.sha256) throw new Error(`sha256 mismatch for ${z.url}: ${sum}`);
  return buf;
}

function jsonl<T>(files: Record<string, Uint8Array>, name: string): T[] {
  const data = files[name];
  if (!data) throw new Error(`Missing ${name} in zip`);
  return new TextDecoder()
    .decode(data)
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as T);
}

async function readSpec<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(join(root, "scripts/spec", name), "utf8")) as T;
}

async function writeText(rel: string, body: string): Promise<void> {
  const file = join(root, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, body);
}

async function writeJson(rel: string, value: unknown): Promise<void> {
  await writeText(rel, JSON.stringify(value));
}

async function countFiles(dir: string): Promise<number> {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    n += e.isDirectory() ? await countFiles(join(dir, e.name)) : 1;
  }
  return n;
}

async function upToDate(dir: string, sha: string, expected?: number): Promise<number | null> {
  const marker = await readFile(markerPath(cacheDir, join(root, "public"), dir), "utf8").catch(() => null);
  if (!marker) return null;
  const [hash, count] = marker.trim().split("\n");
  const n = await countFiles(dir);
  if (hash !== sha || n !== Number(count) || (expected !== undefined && n !== expected)) return null;
  console.log(`skipped ${relative(root, dir)} (unchanged, ${n} files)`);
  return n;
}

async function markSource(dir: string, sha: string, count: number): Promise<void> {
  const marker = markerPath(cacheDir, join(root, "public"), dir);
  await mkdir(dirname(marker), { recursive: true });
  await writeFile(marker, markerContent(sha, count));
  await rm(join(dir, ".source"), { force: true }).catch(() => {});
}

function textPairs(zip: Buffer): [string, string][] {
  const files = unzipSync(new Uint8Array(zip), { filter: (f) => f.name === "strings.jsonl" });
  const text = new TextDecoder().decode(files["strings.jsonl"]);
  const pairs: [string, string][] = [];
  for (let start = 0; start < text.length; ) {
    let end = text.indexOf("\n", start);
    if (end < 0) end = text.length;
    const line = text.slice(start, end);
    start = end + 1;
    if (!line.trim()) continue;
    const r = JSON.parse(line) as { label_hash: string; text_plain?: string | null };
    const t = (r.text_plain || "").trim();
    if (t) pairs.push([r.label_hash, t]);
  }
  return pairs;
}

async function writeImages(zipSpec: { sha256: string }, load: () => Promise<Buffer>, name: string): Promise<number> {
  const out = join(root, "public/img", name);
  const current = await upToDate(out, zipSpec.sha256);
  if (current !== null) return current;
  const files = unzipSync(new Uint8Array(await load()), { filter: (f) => f.name.endsWith(".webp") || f.name === "pictures.csv" });
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  let n = 0;
  for (const row of parseCsv(new TextDecoder().decode(files["pictures.csv"]))) {
    const data = files[row.file];
    if (!data) throw new Error(`Missing ${name} image ${row.file}`);
    await writeFile(join(out, `${row.key}.webp`), data);
    n++;
  }
  await markSource(out, zipSpec.sha256, n);
  return n;
}

function isWebp(buf: Buffer): boolean {
  return buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP";
}

async function writeWatchImages(
  watches: ClothingItem[],
  spec: Record<string, Record<string, string>>,
): Promise<number> {
  const entries = watches.flatMap((item) =>
    item.v.map((v) => {
      const url = spec[item.en]?.[v.en];
      if (!url) throw new Error(`Missing watch image URL for ${item.en} / ${v.en || "(default)"}`);
      return { id: v.id, url };
    }),
  );
  if (new Set(entries.map((e) => e.id)).size !== entries.length) throw new Error("Duplicate watch variant id");
  const sha = createHash("sha256").update(JSON.stringify(spec)).digest("hex");
  const out = join(root, "public/img", "watches");
  const current = await upToDate(out, sha, entries.length);
  if (current !== null) return current;

  const urls = [...new Set(entries.map((e) => e.url))];
  const buffers = new Map<string, Buffer>();
  for (let i = 0; i < urls.length; i += 8) {
    await Promise.all(
      urls.slice(i, i + 8).map(async (url) => {
        const u = new URL(url);
        const buf = await cached(url, join("watch-images", u.host, u.pathname.replace(/^\/+/, "")));
        if (!isWebp(buf)) throw new Error(`Invalid WebP for ${url}`);
        buffers.set(url, buf);
      }),
    );
  }

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const { id, url } of entries) {
    await writeFile(join(out, `${id}.webp`), buffers.get(url)!);
  }
  await markSource(out, sha, entries.length);
  return entries.length;
}

type ClothingImageSource = string | Record<string, string>;
type ClothingImageSpec = Record<string, Record<string, ClothingImageSource>>;

function clothingImageUrl(source: ClothingImageSource, ch: string | null | undefined): string | null {
  if (typeof source === "string") return source;
  if (ch && source[ch]) return source[ch];
  return source.J ?? source.L ?? Object.values(source)[0] ?? null;
}

function clothingImageUrls(source: ClothingImageSource): string[] {
  return typeof source === "string" ? [source] : Object.values(source);
}

async function writeClothingImages(items: ClothingItem[], spec: ClothingImageSpec): Promise<number> {
  const entries: { id: string; url: string }[] = [];
  const used = new Set<string>();
  const usedUrls = new Set<string>();
  for (const item of items) {
    if (item.sub === "watches") {
      if (spec[item.en]) throw new Error(`Watch item in clothing image spec: ${item.en}`);
      continue;
    }
    for (const v of item.v) {
      const source = spec[item.en]?.[v.en];
      if (!source) continue;
      const url = clothingImageUrl(source, v.ch);
      if (!url) throw new Error(`Missing clothing image URL for ${item.en} / ${v.en}`);
      entries.push({ id: v.id, url });
      used.add(`${item.en}\0${v.en}`);
      usedUrls.add(url);
    }
  }
  for (const [itemEn, variants] of Object.entries(spec)) {
    for (const [variantEn, source] of Object.entries(variants)) {
      if (!used.has(`${itemEn}\0${variantEn}`)) {
        throw new Error(`Unused clothing image URL for ${itemEn} / ${variantEn}`);
      }
      for (const url of clothingImageUrls(source)) {
        if (!usedUrls.has(url)) throw new Error(`Unused clothing image URL for ${itemEn} / ${variantEn}`);
      }
    }
  }
  if (new Set(entries.map((e) => e.id)).size !== entries.length) throw new Error("Duplicate clothing variant id");
  const sha = createHash("sha256").update(JSON.stringify(spec)).digest("hex");
  const out = join(root, "public/img", "clothing");
  const current = await upToDate(out, sha, entries.length);
  if (current !== null) return current;

  const urls = [...new Set(entries.map((e) => e.url))];
  const buffers = new Map<string, Buffer>();
  for (let i = 0; i < urls.length; i += 8) {
    await Promise.all(
      urls.slice(i, i + 8).map(async (url) => {
        const u = new URL(url);
        const buf = await cached(url, join("clothing-images", u.host, u.pathname.replace(/^\/+/, "")));
        if (!isWebp(buf)) throw new Error(`Invalid WebP for ${url}`);
        buffers.set(url, buf);
      }),
    );
  }

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const { id, url } of entries) {
    await writeFile(join(out, `${id}.webp`), buffers.get(url)!);
  }
  await markSource(out, sha, entries.length);
  return entries.length;
}

async function writeBarberImages(items: BarberItem[], spec: Record<string, string>): Promise<number> {
  const entries: { id: string; url: string }[] = [];
  const used = new Set<string>();
  for (const item of items) {
    const url = spec[item.id];
    if (!url) {
      if (BARBER_IMAGE_CATS.has(item.cat)) throw new Error(`Missing barber image URL for ${item.en} (${item.cat})`);
      continue;
    }
    if (!BARBER_IMAGE_CATS.has(item.cat)) throw new Error(`Unsupported barber image category for ${item.en}: ${item.cat}`);
    entries.push({ id: item.id, url });
    used.add(item.id);
  }
  for (const id of Object.keys(spec)) {
    if (!used.has(id)) throw new Error(`Unused barber image URL for ${id}`);
  }
  if (new Set(entries.map((e) => e.id)).size !== entries.length) throw new Error("Duplicate barber item id");
  const sha = createHash("sha256").update(JSON.stringify(spec)).digest("hex");
  const out = join(root, "public/img", "barber");
  const current = await upToDate(out, sha, entries.length);
  if (current !== null) return current;

  const urls = [...new Set(entries.map((e) => e.url))];
  const buffers = new Map<string, Buffer>();
  for (let i = 0; i < urls.length; i += 8) {
    await Promise.all(
      urls.slice(i, i + 8).map(async (url) => {
        const u = new URL(url);
        const buf = await cached(url, join("barber-images", u.host, u.pathname.replace(/^\/+/, "")));
        if (!isWebp(buf)) throw new Error(`Invalid WebP for ${url}`);
        buffers.set(url, buf);
      }),
    );
  }

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const { id, url } of entries) {
    await writeFile(join(out, `${id}.webp`), buffers.get(url)!);
  }
  await markSource(out, sha, entries.length);
  return entries.length;
}

async function writeTattooImages(items: TattooItem[], spec: Record<string, string>): Promise<number> {
  const entries: { id: string; url: string }[] = [];
  const used = new Set<string>();
  for (const item of items) {
    for (const v of item.v) {
      const url = spec[v.id];
      if (!url) continue;
      entries.push({ id: v.id, url });
      used.add(v.id);
    }
  }
  for (const id of Object.keys(spec)) {
    if (!used.has(id)) throw new Error(`Unused tattoo image URL for ${id}`);
  }
  if (new Set(entries.map((e) => e.id)).size !== entries.length) throw new Error("Duplicate tattoo variant id");
  const sha = createHash("sha256").update(JSON.stringify(spec)).digest("hex");
  const out = join(root, "public/img", "tattoos");
  const current = await upToDate(out, sha, entries.length);
  if (current !== null) return current;

  const urls = [...new Set(entries.map((e) => e.url))];
  const buffers = new Map<string, Buffer>();
  for (let i = 0; i < urls.length; i += 8) {
    await Promise.all(
      urls.slice(i, i + 8).map(async (url) => {
        const u = new URL(url);
        const buf = await cached(url, join("tattoo-images", u.host, u.pathname.replace(/^\/+/, "")));
        if (!isWebp(buf)) throw new Error(`Invalid WebP for ${url}`);
        buffers.set(url, buf);
      }),
    );
  }

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const { id, url } of entries) {
    await writeFile(join(out, `${id}.webp`), buffers.get(url)!);
  }
  await markSource(out, sha, entries.length);
  return entries.length;
}

async function writeAerialTiles(spec: { sha256: string }, load: () => Promise<Buffer>): Promise<number> {
  const out = join(root, "public/tiles-aerial");
  const expected = Array.from({ length: AERIAL_MAX_ZOOM + 1 }, (_, z) => tileGrid(z)).reduce(
    (n, g) => n + g.cols * g.rows,
    0,
  );
  const current = await upToDate(out, spec.sha256, expected);
  if (current !== null) return current;

  const jpeg = await load();
  await rm(out, { recursive: true, force: true });
  const corner = await sharp(jpeg, { limitInputPixels: false })
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer();
  const background = { r: corner[0], g: corner[1], b: corner[2] };
  const decoded = await sharp(jpeg, { limitInputPixels: false })
    .removeAlpha()
    .extend({ left: AERIAL_LEFT_PAD, background })
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (decoded.info.width !== AERIAL_WIDTH || decoded.info.height !== AERIAL_HEIGHT) {
    throw new Error(`Unexpected aerial size ${decoded.info.width}x${decoded.info.height} (source ${AERIAL_SOURCE_WIDTH})`);
  }
  const channels = decoded.info.channels;

  for (let z = 0; z <= AERIAL_MAX_ZOOM; z++) {
    const { width, height, cols, rows } = tileGrid(z);
    const level =
      z === AERIAL_MAX_ZOOM
        ? decoded.data
        : await sharp(decoded.data, { raw: { width: AERIAL_WIDTH, height: AERIAL_HEIGHT, channels } })
            .resize(width, height, { kernel: "lanczos3" })
            .raw()
            .toBuffer();
    const jobs: { x: number; y: number }[] = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) jobs.push({ x, y });
    for (let i = 0; i < jobs.length; i += 16) {
      await Promise.all(
        jobs.slice(i, i + 16).map(async ({ x, y }) => {
          const left = x * AERIAL_TILE;
          const top = y * AERIAL_TILE;
          const w = Math.min(AERIAL_TILE, width - left);
          const h = Math.min(AERIAL_TILE, height - top);
          const dir = join(out, String(z), String(x));
          await mkdir(dir, { recursive: true });
          await sharp(level, { raw: { width, height, channels } })
            .extract({ left, top, width: w, height: h })
            .extend({ right: AERIAL_TILE - w, bottom: AERIAL_TILE - h, background })
            .jpeg({ quality: 80 })
            .toFile(join(dir, `${y}.jpg`));
        }),
      );
    }
  }
  const written = await countFiles(out);
  await markSource(out, spec.sha256, written);
  return written;
}

async function importAll(): Promise<void> {
  const shops = unzipSync(new Uint8Array(await cachedZip(ZIPS.shops)));
  const menus = unzipSync(new Uint8Array(await cachedZip(ZIPS.menus)));
  const animalFiles = unzipSync(new Uint8Array(await cachedZip(ZIPS.animals)), {
    filter: (f) => f.name === "menu_animals.jsonl",
  });
  const animalImageCount = await writeImages(ZIPS.animalImages, () => cachedZip(ZIPS.animalImages), "animals");
  const weaponImageCount = await writeImages(ZIPS.weaponImages, () => cachedZip(ZIPS.weaponImages), "weapons");
  const aerialTileCount = await writeAerialTiles(ZIPS.aerial, () => cachedZip(ZIPS.aerial));
  const weaponFiles = unzipSync(new Uint8Array(await cachedZip(ZIPS.weapons)), { filter: (f) => f.name === "menu_weapons.jsonl" });
  const storyFiles = unzipSync(new Uint8Array(await cachedZip(ZIPS.story)), {
    filter: (f) => f.name === "missions.jsonl" || f.name === "objectives.jsonl",
  });
  const mapShopFiles = unzipSync(new Uint8Array(await cachedZip(ZIPS.mapLayers)), { filter: (f) => f.name === "map_shops.jsonl" });
  const dict = buildTextDict(textPairs(await cachedZip(ZIPS.textEn)), textPairs(await cachedZip(ZIPS.textZh)));

  const placesSpec = await readSpec<PlacesSpec>("places-groups.json");
  const taxonomy = await readSpec<
    CatalogTaxonomy & {
      gangs: GangsSpec;
      vehicles: { classZh: Record<string, string>; ratingKeys: string[] };
      weapons: { ratingKeys: string[] };
      stores: StoresSpec;
    }
  >("catalog-taxonomy.json");

  const snapshotSpec = JSON.parse(
    await readFile(join(root, "scripts/spec/gtavimap-snapshot.json"), "utf8"),
  ) as SnapshotArchive;
  if (snapshotSpec.snapshot !== placesSpec.gtavimapSnapshot) {
    throw new Error(`GTAVIMap snapshot mismatch: ${snapshotSpec.snapshot} != ${placesSpec.gtavimapSnapshot}`);
  }
  const snapshotFiles = readSnapshotArchive(
    new Uint8Array(await readFile(join(root, snapshotSpec.archive))),
    snapshotSpec.sha256,
  );
  const readGtavimap = async <T>(rel: string): Promise<T> => {
    const data = snapshotFiles[rel];
    if (!data) throw new Error(`Missing GTAVIMap snapshot file: ${rel}`);
    return JSON.parse(new TextDecoder().decode(data)) as T;
  };
  const datasetList = await readGtavimap<{ datasets: { path: string }[] }>("data/datasets.json");
  const datasets: RawDatasetCategory[][] = [];
  for (const d of datasetList.datasets) datasets.push(await readGtavimap<RawDatasetCategory[]>(d.path));
  const curatedVehicles = await readSpec<CuratedVehicleLocation[]>("vehicle-locations.json");
  if (curatedVehicles.length) {
    datasets.push([
      {
        key: "standout_vehicles",
        group: "vehicles",
        collectible: false,
        markers: curatedVehicles.map((p) => ({
          key: p.key,
          x: p.x,
          y: p.y,
          name: p.name,
          nameZh: p.nameZh,
          desc: p.desc,
        })),
      },
    ]);
  }
  const en = await readGtavimap<Locale>("locales/en.json");
  const zh = await readGtavimap<Locale>("locales/zh-Hans.json");

  const summary = JSON.parse((await cachedLeonida("map/summary.json")).toString("utf8")) as {
    perCategory: { slug: string; name: string; group: string; file: string }[];
  };
  const landmarks: LandmarkCategory[] = [];
  for (const c of summary.perCategory) {
    if (c.group !== "Landmarks") continue;
    const file = JSON.parse((await cachedLeonida(c.file)).toString("utf8")) as Pick<LandmarkCategory, "items">;
    landmarks.push({ slug: c.slug, name: c.name, items: file.items });
  }

  const vehicleSnapshot = await readSpec<ViceAtlasSnapshot>("vice-atlas-cars.json");
  const vehicles = buildViceAtlasVehicles(vehicleSnapshot);
  const vehicleImageCount = await importViceAtlasPhotos(
    vehicles,
    join(root, "public/img/vehicles"),
    cacheDir,
  );
  const places = buildPlaces({
    datasets,
    landmarks,
    en,
    zh,
    spec: placesSpec,
    dict,
    vehicleNames: vehicles.vehicles.map((v) => v.en),
  });
  const catalog = buildCatalog({
    clothingGroups: jsonl(shops, "catalog_clothing_groups.jsonl"),
    clothing: jsonl(shops, "catalog_clothing.jsonl"),
    barber: jsonl(shops, "catalog_barber.jsonl"),
    tattoos: jsonl(shops, "catalog_tattoos.jsonl"),
    taxonomy,
  });
  const viData = await cached(
    `https://raw.githubusercontent.com/ragetools/vi-data/${VIDATA_COMMIT}/items.json`,
    join(`vi-data-${VIDATA_COMMIT.slice(0, 8)}`, "items.json"),
  );
  if (createHash("sha256").update(viData).digest("hex") !== VIDATA_SHA256) throw new Error("sha256 mismatch for vi-data items.json");
  const viSwatches = await cached(
    `https://raw.githubusercontent.com/ragetools/vi-data/${VIDATA_COMMIT}/swatches.json`,
    join(`vi-data-${VIDATA_COMMIT.slice(0, 8)}`, "swatches.json"),
  );
  if (createHash("sha256").update(viSwatches).digest("hex") !== VIDATA_SWATCHES_SHA256) throw new Error("sha256 mismatch for vi-data swatches.json");
  mergeSwatches(
    catalog,
    (JSON.parse(viData.toString("utf8")) as { items: SwatchItem[] }).items,
    (JSON.parse(viSwatches.toString("utf8")) as { swatches: BarberSwatch[] }).swatches,
  );
  const watchImagesSpec = await readSpec<Record<string, Record<string, string>>>("watch-images.json");
  const watchImageCount = await writeWatchImages(
    catalog.clothing.filter((c) => c.sub === "watches"),
    watchImagesSpec,
  );
  const clothingImagesSpec = await readSpec<ClothingImageSpec>("clothing-images.json");
  const clothingImageCount = await writeClothingImages(catalog.clothing, clothingImagesSpec);
  const barberImagesSpec = await readSpec<Record<string, string>>("barber-images.json");
  const barberImageCount = await writeBarberImages(catalog.barber, barberImagesSpec);
  const tattooImagesSpec = await readSpec<Record<string, string>>("tattoo-images.json");
  const tattooImageCount = await writeTattooImages(catalog.tattoos, tattooImagesSpec);
  const gangs = buildGangs(jsonl<RawGangOp>(menus, "gang_operations.jsonl"), places.groups, places.points, taxonomy.gangs, dict);
  const cheats = buildCheats(jsonl<RawCheat>(menus, "cheats.jsonl"), dict);
  const animals = buildAnimals(jsonl<RawAnimal>(animalFiles, "menu_animals.jsonl"), dict);
  const weaponAcquisition = await readWeaponAcquisition(root);

  const weapons = buildWeapons(
    jsonl<RawWeapon>(weaponFiles, "menu_weapons.jsonl"),
    jsonl<RawEquipment>(menus, "equipment.jsonl"),
    taxonomy.weapons,
    dict,
    weaponAcquisition,
  );
  const story = buildStory(
    jsonl<RawStoryMission>(storyFiles, "missions.jsonl"),
    jsonl<RawObjective>(storyFiles, "objectives.jsonl"),
    jsonl<RawRecap>(menus, "story_recap.jsonl"),
    dict,
  );
  const regionFile = await readGtavimap<{ markers: RawRegion[] }[]>("data/gtavi/regions.json");
  const regions = buildRegions(regionFile[0].markers, dict);
  const stores = buildStores(
    jsonl<RawShop>(mapShopFiles, "map_shops.jsonl"),
    places.groups,
    places.points,
    taxonomy.stores,
    nearestAreaFinder(landmarks),
    dict,
  );

  await writeJson("public/data/places.json", places);
  await writeJson("public/data/catalog.json", catalog);
  await writeJson("public/data/progress-index.json", buildProgressIndex(places, catalog));
  await writeJson("public/data/gangs.json", gangs);
  await writeJson("public/data/cheats.json", cheats);
  await writeJson("public/data/animals.json", animals);
  await writeJson("public/data/vehicles.json", vehicles);
  await writeJson("public/data/weapons.json", weapons);
  await writeJson("public/data/story.json", story);
  await writeJson("public/data/regions.json", regions);
  await writeJson("public/data/stores.json", stores);
  await writeJson("public/data/search-index.json", buildSearchIndex({ places, catalog, vehicles, weapons, animals, cheats }));
  await writeText("scripts/spec/asset-manifest.json", serializeAssetManifest(await buildAssetManifest(join(root, "public"))));

  const P = places.points;
  const withField = (f: keyof (typeof P)[number]) => P.filter((p) => f in p).length;
  const watches = catalog.clothing.filter((c) => c.sub === "watches");
  const ops = gangs.gangs.flatMap((g) => g.ops);
  const report: [string, number][] = [
    ["place groups", places.groups.length],
    ["place categories", places.groups.reduce((n, g) => n + g.categories.length, 0)],
    ["place points", P.length],
    ["points gtavimap", P.filter((p) => p.s === "gtavimap").length],
    ["points gtadb", P.filter((p) => p.s === "gtadb").length],
    ["points with e", withField("e")],
    ["points with a", withField("a")],
    ["points with d", withField("d")],
    ["points with h", withField("h")],
    ["points with code", withField("code")],
    ["points with cl", withField("cl")],
    ["points with p", withField("p")],
    ["points with tr", withField("tr")],
    ["track categories", places.groups.reduce((n, g) => n + g.categories.filter((c) => c.track).length, 0)],
    ["clothing items", catalog.clothing.length],
    ["clothing variants", catalog.clothing.reduce((n, c) => n + c.v.length, 0)],
    ["watch variants", watches.reduce((n, c) => n + c.v.length, 0)],
    ["watch images", watchImageCount],
    ["clothing images", clothingImageCount],
    ["barber items", catalog.barber.length],
    ["barber images", barberImageCount],
    ["clothing variants with swatch", catalog.clothing.reduce((n, c) => n + c.v.filter((v) => v.sw).length, 0)],
    ["barber items with swatch", catalog.barber.filter((b) => b.sw).length],
    ["tattoo items", catalog.tattoos.length],
    ["tattoo variants", catalog.tattoos.reduce((n, t) => n + t.v.length, 0)],
    ["tattoo images", tattooImageCount],
    ["gangs", gangs.gangs.length],
    ["gang ops", ops.length],
    ["ops with place", ops.filter((o) => o.place).length],
    ["cheats", cheats.cheats.length],
    ["animals", animals.animals.length],
    ["animal images", animalImageCount],
    ["vehicles", vehicles.vehicles.length],
    ["vehicle types", vehicles.types.length],
    ["vehicle collection types", vehicles.collectionTypes.length],
    ["weapons", weapons.weapons.length],
    ["weapons with ratings", weapons.weapons.filter((w) => w.r).length],
    ["equipment", weapons.equipment.length],
    ["chapters", story.chapters.length],
    ["missions", story.chapters.reduce((n, c) => n + c.missions.length, 0)],
    ["missions with objectives", story.chapters.reduce((n, c) => n + c.missions.filter((m) => m.obj).length, 0)],
    ["regions", regions.regions.length],
    ["stores", stores.stores.length],
    ["stores with place", stores.stores.filter((s) => s.place).length],
    ["store brands", new Set(stores.stores.map((s) => s.brand)).size],
    ["variants with colour", catalog.clothing.reduce((n, c) => n + c.v.filter((v) => v.col).length, 0)],
    ["vehicle images", vehicleImageCount],
    ["weapon images", weaponImageCount],
    ["aerial tiles", aerialTileCount],
  ];
  for (const [k, v] of report) console.log(`${k.padEnd(20)} ${v}`);
  console.log(`ops without place: ${ops.filter((o) => !o.en || !o.place).map((o) => o.en).join(", ") || "-"}`);
}

const io = { log: console.log, error: console.error };
const args = importArgs(process.argv.slice(2));
if (args.help) {
  io.log("usage: npm run data");
  process.exitCode = 0;
} else {
  const missing = preflightImport(root);
  if (missing.length > 0) {
    for (const message of missing) io.error(message);
    process.exitCode = 1;
  } else {
    await importAll();
  }
}
