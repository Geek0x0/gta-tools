import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type {
  CollectionTypeOption,
  Vehicle,
  VehiclesData,
  VehicleTypeGroup,
} from "../../src/data/types.ts";

export interface RawViceAtlasCar {
  id: string;
  en: string;
  cat: Vehicle["cat"];
  types: string[];
  name_zh?: string;
  model_zh?: string;
  pic?: string;
  base?: string;
  photoBase?: string;
  alsoBase?: boolean;
  style?: string;
  realModel?: Vehicle["realModel"];
  aliases?: string[];
  [key: string]: unknown;
}

export interface ViceAtlasSnapshot {
  sourceUrl: string;
  fetchedAt: string;
  sourceSha256: string;
  cars: RawViceAtlasCar[];
}

const TYPE_GROUP_DEFS: VehicleTypeGroup[] = [
  {
    label: "乘用与越野",
    types: ["超跑", "跑车", "轿跑", "肌肉车", "轿车", "代步车", "SUV", "越野"],
  },
  {
    label: "多用途与特种",
    types: ["皮卡", "厢式车", "房车", "卡车", "运输车", "作业车", "应急车", "军用"],
  },
  {
    label: "两轮、水上与飞行",
    types: ["摩托", "自行车", "水上", "飞行"],
  },
];

const COLLECTION_TYPES: readonly CollectionTypeOption[] = Object.freeze([
  { id: "all", label: "全部" },
  { id: "rare", label: "稀有" },
  { id: "limited", label: "限定" },
  { id: "easter_egg", label: "彩蛋" },
  { id: "gang", label: "帮派据点" },
  { id: "street", label: "普通车" },
]);

function isBase(vehicle: Vehicle): boolean {
  return vehicle.cat === "street" || vehicle.alsoBase === true;
}

function modelKey(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function parseViceAtlasCarsScript(script: string): RawViceAtlasCar[] {
  const match = script.match(/const cars = (\[[\s\S]*?\]);\s*window\.garageImageGroups/);
  if (!match) {
    throw new Error("vice-atlas cars array not found in source script");
  }
  return JSON.parse(match[1]) as RawViceAtlasCar[];
}

export function parseViceAtlasPhotoPack(script: string): Record<string, string> {
  const match = script.match(/Object\.assign\(vehiclePhotoURLs,\s*(\{[\s\S]*\})\)\s*;?/);
  if (!match) {
    throw new Error("vice-atlas photo pack object not found in source script");
  }
  return JSON.parse(match[1]) as Record<string, string>;
}

function parseViceAtlasPhotoGroups(script: string): Record<string, number> {
  const match = script.match(/const vehiclePhotoGroups\s*=\s*(\{[\s\S]*?\})\s*;/);
  if (!match) {
    throw new Error("vice-atlas photo groups object not found in index script");
  }
  return JSON.parse(match[1]) as Record<string, number>;
}

const PHOTO_PACKS_BASE = "https://vice-atlas-c9b.pages.dev/cars/photo-packs";

async function cachedPhotoPack(cacheDir: string, name: string): Promise<string> {
  const dir = join(cacheDir, "vice-atlas", "photo-packs");
  const file = resolve(dir, name);
  if (!file.startsWith(resolve(dir) + sep)) {
    throw new Error(`vice-atlas photo pack path escapes cache dir: ${name}`);
  }
  if (!existsSync(file)) {
    const url = `${PHOTO_PACKS_BASE}/${name}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`GET ${url}: ${res.status}`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
  return readFile(file, "utf8");
}

export async function importViceAtlasPhotos(
  data: VehiclesData,
  outDir: string,
  cacheDir: string,
): Promise<number> {
  const pics = [
    ...new Set(
      data.vehicles
        .map((vehicle) => vehicle.pic)
        .filter((pic): pic is string => typeof pic === "string" && pic.length > 0),
    ),
  ];
  if (pics.length === 0) return 0;

  const index = parseViceAtlasPhotoGroups(await cachedPhotoPack(cacheDir, "index.js"));
  const packIndices = new Set<number>();
  for (const pic of pics) {
    const group = index[pic];
    if (group === undefined) {
      throw new Error(`vice-atlas photo "${pic}" not found in photo pack index`);
    }
    packIndices.add(group);
  }

  const photoUrls: Record<string, string> = {};
  for (const group of [...packIndices].sort((a, b) => a - b)) {
    const pack = parseViceAtlasPhotoPack(await cachedPhotoPack(cacheDir, `${group}.js`));
    Object.assign(photoUrls, pack);
  }

  const prefix = "data:image/webp;base64,";
  const outRoot = resolve(outDir);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outRoot, { recursive: true });
  for (const pic of pics) {
    const url = photoUrls[pic];
    if (!url) throw new Error(`vice-atlas photo "${pic}" missing from photo packs`);
    if (!url.startsWith(prefix)) {
      throw new Error(`vice-atlas photo "${pic}" is not a base64 WebP data URL`);
    }
    const file = resolve(outRoot, pic);
    if (!file.startsWith(outRoot + sep)) {
      throw new Error(`vice-atlas photo filename escapes output dir: ${pic}`);
    }
    await writeFile(file, Buffer.from(url.slice(prefix.length), "base64"));
  }
  return pics.length;
}

export function buildViceAtlasVehicles(snapshot: ViceAtlasSnapshot): VehiclesData {
  const vehicles = snapshot.cars.map((raw): Vehicle => ({
    ...raw,
    id: raw.id,
    en: raw.en,
    zh: raw.name_zh || raw.model_zh || raw.en,
    modelZh: raw.model_zh,
    cat: raw.cat,
    alsoBase: raw.alsoBase,
    types: raw.types,
    style: raw.style,
    base: raw.base,
    realModel: raw.realModel,
    aliases: raw.aliases,
    pic: raw.pic,
  }));

  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const baseModels = new Map<string, Vehicle>();
  for (const vehicle of vehicles) {
    if (isBase(vehicle)) baseModels.set(modelKey(vehicle.en), vehicle);
  }

  for (const vehicle of vehicles) {
    if (vehicle.pic) continue;
    let fallback: string | undefined;
    if (vehicle.photoBase) {
      fallback = byId.get(vehicle.photoBase)?.pic;
    } else if (vehicle.base) {
      fallback = baseModels.get(modelKey(vehicle.base))?.pic;
    }
    if (fallback) vehicle.pic = fallback;
  }

  const usedTypes = new Set<string>();
  for (const vehicle of vehicles) {
    for (const type of vehicle.types) usedTypes.add(type);
  }

  const typeGroups = TYPE_GROUP_DEFS.map((group) => ({
    label: group.label,
    types: group.types.filter((type) => usedTypes.has(type)),
  })).filter((group) => group.types.length > 0);

  return {
    types: typeGroups.flatMap((group) => group.types),
    typeGroups,
    collectionTypes: COLLECTION_TYPES.map((option) => ({ ...option })),
    vehicles,
  };
}
