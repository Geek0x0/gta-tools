import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { WeaponAcquisition, WeaponAcquisitionOverlay } from "../../src/data/types.ts";

const KINDS = new Set(["buy", "found", "taken", "base", "gift", "mission"]);
const CONFIDENCES = new Set(["game", "verified", "single", "curated"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function fail(path: string, message: string): never {
  throw new Error(`${path}: ${message}`);
}

function parseEntry(id: string, raw: unknown): WeaponAcquisition {
  const path = `weapons.${id}`;
  if (!isPlainObject(raw)) fail(path, "entry must be an object");

  const { kind, price, priceNote, unlock, whereZh, sources, confidence, missable } = raw;

  if (typeof kind !== "string" || !KINDS.has(kind)) {
    fail(`${path}.kind`, `invalid kind ${JSON.stringify(kind)}`);
  }
  if (price !== null && (typeof price !== "number" || !Number.isInteger(price) || price < 0)) {
    fail(`${path}.price`, `price must be a non-negative integer or null, got ${JSON.stringify(price)}`);
  }
  if (priceNote !== undefined && priceNote !== null) {
    if (typeof priceNote !== "string" || priceNote.trim().length === 0) {
      fail(`${path}.priceNote`, "priceNote must be a non-empty string or null");
    }
  }
  const note = typeof priceNote === "string" ? priceNote : undefined;
  if (kind === "buy" && price === null && note === undefined) {
    fail(`${path}.priceNote`, "buy entry with null price requires priceNote");
  }
  if (typeof unlock !== "string" || unlock.trim().length === 0) {
    fail(`${path}.unlock`, "unlock must be a non-empty string");
  }
  if (typeof whereZh !== "string" || whereZh.trim().length === 0) {
    fail(`${path}.whereZh`, "whereZh must be a non-empty string");
  }
  if (!Array.isArray(sources) || sources.length === 0) {
    fail(`${path}.sources`, "sources must be a non-empty array");
  }
  for (let i = 0; i < sources.length; i++) {
    const source = sources[i];
    if (typeof source !== "string") {
      fail(`${path}.sources[${i}]`, "source must be a string");
    }
    if (!source.startsWith("https://") && source !== "game:shop_items") {
      fail(
        `${path}.sources[${i}]`,
        `invalid source ${JSON.stringify(source)}: expected an https URL or game:shop_items`,
      );
    }
  }
  if (typeof confidence !== "string" || !CONFIDENCES.has(confidence)) {
    fail(`${path}.confidence`, `invalid confidence ${JSON.stringify(confidence)}`);
  }
  if (missable !== undefined && typeof missable !== "boolean") {
    fail(`${path}.missable`, "missable must be a boolean");
  }

  const hasShop = sources.includes("game:shop_items");
  if (hasShop && confidence !== "game") {
    fail(`${path}.confidence`, 'confidence must be "game" when sources includes game:shop_items');
  }
  if (confidence === "game" && !hasShop) {
    fail(`${path}.sources`, 'sources must include game:shop_items when confidence is "game"');
  }

  const entry: WeaponAcquisition = {
    kind: kind as WeaponAcquisition["kind"],
    price: price as number | null,
    unlock,
    whereZh,
    sources: sources as string[],
    confidence: confidence as WeaponAcquisition["confidence"],
  };
  if (note !== undefined) entry.priceNote = note;
  if (missable !== undefined) entry.missable = missable;
  return entry;
}

export function parseWeaponAcquisition(raw: unknown): WeaponAcquisitionOverlay {
  if (!isPlainObject(raw)) fail("overlay", "must be an object");
  const { snapshot, weapons } = raw;
  if (typeof snapshot !== "string" || snapshot.trim().length === 0) {
    fail("snapshot", "snapshot must be a non-empty string");
  }
  if (!isPlainObject(weapons)) fail("weapons", "weapons must be an object");
  const parsed: Record<string, WeaponAcquisition> = {};
  for (const [id, entry] of Object.entries(weapons)) {
    parsed[id] = parseEntry(id, entry);
  }
  return { snapshot, weapons: parsed };
}

export function validateWeaponAcquisitionCoverage(overlay: WeaponAcquisitionOverlay, weaponIds: string[]): void {
  const expected = new Set(weaponIds);
  const actual = new Set(Object.keys(overlay.weapons));
  const missing = [...expected].filter((id) => !actual.has(id));
  const extra = [...actual].filter((id) => !expected.has(id));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `weapon acquisition coverage mismatch; missing: ${missing.join(", ") || "(none)"}; extra: ${extra.join(", ") || "(none)"}`,
    );
  }
}

export async function readWeaponAcquisition(root: string): Promise<WeaponAcquisitionOverlay> {
  const file = join(root, "scripts/spec/weapons-acquisition.json");
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    throw new Error(`Failed to read ${file}: ${(error as Error).message}`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new Error(`Failed to parse ${file}: ${(error as Error).message}`);
  }
  try {
    return parseWeaponAcquisition(raw);
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`);
  }
}
