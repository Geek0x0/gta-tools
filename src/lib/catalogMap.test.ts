import { describe, expect, it } from "vitest";
import type { Animal, ClothingItem, PlacePoint, PlacesData, Store, Vehicle } from "../data/types";
import {
  BARBER_TARGET,
  TATTOO_TARGET,
  WEAPON_TARGET,
  animalTarget,
  clothingTarget,
  mapTargetHref,
  normalizeName,
  vehicleTarget,
} from "./catalogMap";

const pt = (k: string, c: string, n: string, e?: string): PlacePoint => ({ k, c, n, e, x: 0, y: 0, s: "gtavimap" });
const places = (points: PlacePoint[]): PlacesData => ({ snapshot: "2026-12-16", groups: [], points });
const store = (id: string, place: string | null, cats: string[]): Store => ({
  id, en: id, zh: id, brand: id, type: "Clothing", x: 0, y: 0, place, cats,
});
const item = (en: string, sec: string, sub: string): ClothingItem => ({ id: en, en, zh: en, sec, sub, v: [] });
const car = (en: string): Vehicle => ({
  id: en,
  en,
  zh: en,
  cat: "street",
  types: ["跑车"],
  pic: undefined,
});
const animal = (en: string, g: string): Animal => ({ id: en, en, zh: en, desc: "", g });

describe("normalizeName", () => {
  it("folds case, quotes and punctuation", () => {
    expect(normalizeName("Crowex Octane 'Elite' - X")).toBe("crowex octane elite x");
    expect(normalizeName("B&G  Ark-Royal")).toBe("b g ark royal");
  });
});

describe("mapTargetHref", () => {
  it("encodes point, points and category targets", () => {
    expect(mapTargetHref({ kind: "point", key: "a b" })).toBe("/map?place=a%20b");
    expect(mapTargetHref({ kind: "points", keys: ["k1", "k/2"] })).toBe("/map?points=k1,k%2F2");
    expect(mapTargetHref({ kind: "category", categoryId: "native_gun_stores" })).toBe("/map?cat=native_gun_stores");
  });
});

describe("clothingTarget watches", () => {
  const watchPlaces = places([
    pt("w1", "native_luxury_watches", "Crowex Octane 'Elite' - Warehouse"),
    pt("w2", "native_luxury_watches", "Crowex Ambassador - A"),
    pt("w3", "native_luxury_watches", "Crowex Ambassador - B"),
    pt("w4", "native_luxury_watches", "Novak - Rockridge"),
  ]);

  it("matches normalized model base for one and many points", () => {
    expect(clothingTarget(item("Crowex Octane 'Elite'", "accessories", "watches"), watchPlaces, [])).toEqual({ kind: "point", key: "w1" });
    expect(clothingTarget(item("Crowex Ambassador", "accessories", "watches"), watchPlaces, [])).toEqual({ kind: "points", keys: ["w2", "w3"] });
  });

  it("falls back to watch-shelf stores, ignores null places and avoids prefix matches", () => {
    const stores = [store("s1", "p1", ["手表"]), store("s2", null, ["手表"]), store("s3", "p3", ["T恤"])];
    expect(clothingTarget(item("Eraso Analog Watch", "accessories", "watches"), watchPlaces, stores)).toEqual({ kind: "point", key: "p1" });
    expect(clothingTarget(item("Novak Laurent Haute Grandeur", "accessories", "watches"), watchPlaces, stores)).toEqual({ kind: "point", key: "p1" });
    expect(clothingTarget(item("Eraso Analog Watch", "accessories", "watches"), watchPlaces, [])).toBeNull();
  });
});

describe("clothingTarget stores", () => {
  const stores = [
    store("a", "p1", ["T恤"]),
    store("b", null, ["T恤"]),
    store("c", "p2", ["T恤"]),
    store("d", "p2", ["背心"]),
    store("e", "p3", ["背心"]),
  ];

  it("uses matching shelf stores and dedupes place keys", () => {
    expect(clothingTarget(item("Tee", "tops", "t-shirts"), places([]), stores)).toEqual({ kind: "points", keys: ["p1", "p2"] });
    expect(clothingTarget(item("Tank", "tops", "tank-tops"), places([]), stores)).toEqual({ kind: "points", keys: ["p2", "p3"] });
  });

  it("falls back to all stores with places when the shelf category has no match", () => {
    expect(clothingTarget(item("Jacket", "tops", "jackets"), places([]), stores)).toEqual({ kind: "points", keys: ["p1", "p2", "p3"] });
    expect(clothingTarget(item("Odd", "other", "other"), places([]), [])).toBeNull();
  });
});

describe("vehicleTarget", () => {
  const data = places([
    pt("v1", "native_vehicle_spawns", "莫吉托风暴", "Mojito Tempesta"),
    pt("v2", "standout_vehicles", "《传动轴》铁腕", "DriveShaft Gauntlet"),
  ]);

  it("matches exact normalized English names", () => {
    expect(vehicleTarget(car("Mojito Tempesta"), data)).toEqual({ kind: "point", key: "v1" });
    expect(vehicleTarget(car("DriveShaft Gauntlet"), data)).toEqual({ kind: "point", key: "v2" });
    expect(vehicleTarget(car("Other Car"), data)).toBeNull();
  });

  it("returns a category for regular spawn collections and a point for a unique spawn", () => {
    const spawns = places([
      pt("s1", "native_vehicle_model_a", "绝致刺刑官", "Declasse Impaler"),
      pt("s2", "native_vehicle_model_a", "绝致刺刑官", "Declasse Impaler"),
      pt("u1", "native_vehicle_model_b", "独特载具", "Unique Ride"),
    ]);
    expect(vehicleTarget(car("Declasse Impaler"), spawns)).toEqual({ kind: "category", categoryId: "native_vehicle_model_a" });
    expect(vehicleTarget(car("Unique Ride"), spawns)).toEqual({ kind: "point", key: "u1" });
  });

  it("prefers contact/story/standout points over regular spawn collections", () => {
    const mixed = places([
      pt("r1", "randy_vehicles", "格兰馥玛佐路索", "Granforma Zorrusso"),
      pt("s1", "native_vehicle_model_a", "格兰馥玛佐路索", "Granforma Zorrusso"),
      pt("s2", "native_vehicle_model_a", "格兰馥玛佐路索", "Granforma Zorrusso"),
    ]);
    expect(vehicleTarget(car("Granforma Zorrusso"), mixed)).toEqual({ kind: "point", key: "r1" });
  });

  it("matches Wyman numbered cars and yearless contact names without conflating years", () => {
    const special = places([
      pt("w1", "native_wyman_cars", "曼巴GT - 1/4", "'64 Declasse Mamba GT - 1/4"),
      pt("w2", "native_wyman_cars", "曼巴GT - 2/4", "'64 Declasse Mamba GT - 2/4"),
      pt("h1", "moses_vehicles", "恶人", "Annis Hellion"),
      pt("b1", "native_vehicle_model_buffalo", "07猛牛", "'07 Bravado Buffalo"),
    ]);
    expect(vehicleTarget(car("'64 Declasse Mamba GT"), special)).toEqual({ kind: "points", keys: ["w1", "w2"] });
    expect(vehicleTarget(car("'95 Annis Hellion"), special)).toEqual({ kind: "point", key: "h1" });
    expect(vehicleTarget(car("'19 Bravado Buffalo"), special)).toBeNull();
    expect(vehicleTarget(car("'07 Bravado Buffalo"), special)).toEqual({ kind: "point", key: "b1" });
  });
});

describe("animalTarget", () => {
  const data = places([pt("f1", "native_fishing_hotspots", "糖果鱼", "Candy Fish")]);

  it("matches fishing hotspots and falls back to the fishing category", () => {
    expect(animalTarget(animal("Candy Fish", "Fishing"), data)).toEqual({ kind: "point", key: "f1" });
    expect(animalTarget(animal("Rock Sea Bass", "Fishing"), data)).toEqual({ kind: "category", categoryId: "native_fishing_hotspots" });
    expect(animalTarget(animal("Deer", "Mammals"), data)).toBeNull();
  });
});

it("pins category targets", () => {
  expect(BARBER_TARGET).toEqual({ kind: "category", categoryId: "native_hair_beauty" });
  expect(TATTOO_TARGET).toEqual({ kind: "category", categoryId: "native_tattoos" });
  expect(WEAPON_TARGET).toEqual({ kind: "category", categoryId: "native_gun_stores" });
});
