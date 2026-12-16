import type { Animal, ClothingItem, PlacePoint, PlacesData, Store, Vehicle } from "../data/types";
import taxonomy from "../../scripts/spec/catalog-taxonomy.json";

export type MapTarget =
  | { kind: "point"; key: string }
  | { kind: "points"; keys: string[] }
  | { kind: "category"; categoryId: string };

export const BARBER_TARGET: MapTarget = { kind: "category", categoryId: "native_hair_beauty" };
export const TATTOO_TARGET: MapTarget = { kind: "category", categoryId: "native_tattoos" };
export const WEAPON_TARGET: MapTarget = { kind: "category", categoryId: "native_gun_stores" };

const WATCH_CATEGORY = "native_luxury_watches";
const FISHING_CATEGORY = "native_fishing_hotspots";
const VEHICLE_CATEGORIES = new Set(["native_vehicle_spawns", "standout_vehicles"]);

export function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’"]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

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

export function vehicleTarget(item: Vehicle, places: PlacesData): MapTarget | null {
  const matches = matchPointsByName(
    places.points.filter((p) => VEHICLE_CATEGORIES.has(p.c)),
    item.en,
  );
  return targetFromKeys(matches.map((p) => p.k));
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
