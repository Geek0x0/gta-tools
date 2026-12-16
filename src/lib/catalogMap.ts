import type { Animal, ClothingItem, PlacePoint, PlacesData, Store, Vehicle } from "../data/types";
import taxonomy from "../../scripts/spec/catalog-taxonomy.json";
import { normalizeName } from "./norm";

export { normalizeName } from "./norm";

export type MapTarget =
  | { kind: "point"; key: string }
  | { kind: "points"; keys: string[] }
  | { kind: "category"; categoryId: string };

export const BARBER_TARGET: MapTarget = { kind: "category", categoryId: "native_hair_beauty" };
export const TATTOO_TARGET: MapTarget = { kind: "category", categoryId: "native_tattoos" };
export const WEAPON_TARGET: MapTarget = { kind: "category", categoryId: "native_gun_stores" };

const WATCH_CATEGORY = "native_luxury_watches";
const FISHING_CATEGORY = "native_fishing_hotspots";
const SPECIAL_VEHICLE_CATEGORIES = new Set([
  "native_vehicle_spawns",
  "standout_vehicles",
  "randy_vehicles",
  "moses_vehicles",
  "native_wyman_cars",
]);
const SPAWN_CATEGORY_PREFIX = "native_vehicle_model_";

export function mapTargetHref(target: MapTarget): string {
  switch (target.kind) {
    case "point":
      return `/map?place=${encodeURIComponent(target.key)}`;
    case "points":
      return `/map?points=${target.keys.map(encodeURIComponent).join(",")}`;
    case "category":
      return `/map?cat=${encodeURIComponent(target.categoryId)}`;
  }
}

function targetFromKeys(keys: string[]): MapTarget | null {
  const unique: string[] = [];
  for (const key of keys) {
    if (!key || unique.includes(key)) continue;
    unique.push(key);
  }
  if (unique.length === 0) return null;
  if (unique.length === 1) return { kind: "point", key: unique[0] };
  return { kind: "points", keys: unique };
}

const clothingSubZh = new Map<string, string>();
for (const subs of Object.values(taxonomy.clothing.subs)) {
  for (const sub of subs) clothingSubZh.set(sub.id, sub.zh);
}
clothingSubZh.set(taxonomy.clothing.otherSub.id, taxonomy.clothing.otherSub.zh);

function matchPointsByName(points: PlacePoint[], name: string): PlacePoint[] {
  const wanted = normalizeName(name);
  return points.filter((p) => normalizeName(p.e ?? p.n) === wanted);
}

export function clothingTarget(item: ClothingItem, places: PlacesData, stores: Store[]): MapTarget | null {
  if (item.sub === "watches") {
    const watchPoints = places.points.filter((p) => p.c === WATCH_CATEGORY);
    const wanted = normalizeName(item.en);
    const matches = watchPoints.filter((p) => normalizeName(p.n.split(" - ")[0]) === wanted);
    if (matches.length > 0) return targetFromKeys(matches.map((p) => p.k));
    const fallback = stores.filter((s) => s.place !== null && s.cats.includes("手表")).map((s) => s.place as string);
    return targetFromKeys(fallback);
  }

  const zh = clothingSubZh.get(item.sub);
  const shelf = zh === undefined ? [] : stores.filter((s) => s.place !== null && s.cats.includes(zh));
  const chosen = shelf.length > 0 ? shelf : stores.filter((s) => s.place !== null);
  return targetFromKeys(chosen.map((s) => s.place as string));
}

function vehiclePointName(value: string): string {
  return value.replace(/\s+-\s+\d+\/\d+$/, "").trim();
}

function hasYearPrefix(value: string): boolean {
  return /^['’]?\d{2}\s+/.test(value);
}

function stripYearPrefix(value: string): string {
  return value.replace(/^['’]?\d{2}\s+/, "");
}

function vehicleNamesMatch(pointName: string, itemName: string): boolean {
  const point = vehiclePointName(pointName);
  const item = vehiclePointName(itemName);
  if (normalizeName(point) === normalizeName(item)) return true;
  if (hasYearPrefix(point) === hasYearPrefix(item)) return false;
  return normalizeName(stripYearPrefix(point)) === normalizeName(stripYearPrefix(item));
}

export function vehicleTarget(item: Vehicle, places: PlacesData): MapTarget | null {
  const vehiclePoints = places.points.filter(
    (p) => SPECIAL_VEHICLE_CATEGORIES.has(p.c) || p.c.startsWith(SPAWN_CATEGORY_PREFIX),
  );
  const specialMatches = vehiclePoints.filter(
    (p) => SPECIAL_VEHICLE_CATEGORIES.has(p.c) && vehicleNamesMatch(p.e ?? p.n, item.en),
  );
  if (specialMatches.length > 0) return targetFromKeys(specialMatches.map((p) => p.k));

  const byCategory = new Map<string, PlacePoint[]>();
  for (const p of vehiclePoints) {
    if (!p.c.startsWith(SPAWN_CATEGORY_PREFIX) || !vehicleNamesMatch(p.e ?? p.n, item.en)) continue;
    const list = byCategory.get(p.c);
    if (list) list.push(p);
    else byCategory.set(p.c, [p]);
  }
  if (byCategory.size === 0) return null;
  if (byCategory.size === 1) {
    const [categoryId, points] = [...byCategory.entries()][0];
    return points.length === 1 ? { kind: "point", key: points[0].k } : { kind: "category", categoryId };
  }
  return targetFromKeys([...byCategory.values()].flatMap((points) => points.map((p) => p.k)));
}

export function animalTarget(item: Animal, places: PlacesData): MapTarget | null {
  if (item.g !== "Fishing") return null;
  const matches = matchPointsByName(
    places.points.filter((p) => p.c === FISHING_CATEGORY),
    item.en,
  );
  if (matches.length > 0) return targetFromKeys(matches.map((p) => p.k));
  return { kind: "category", categoryId: FISHING_CATEGORY };
}
