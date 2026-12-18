import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type {
  AnimalsData, CatalogData, CheatsData, GangsData, PlacesData, ProgressIndexData,
  RegionsData, SearchIndexData, StoresData, StoryData, StoryGuideData, VehiclesData, WeaponsData,
} from "../../src/data/types.ts";
import { buildProgressIndex } from "./progressIndex.ts";
import { buildSearchIndex } from "./searchIndex.ts";

const root = join(import.meta.dirname, "../..");
const read = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(join(root, "public/data", `${name}.json`), "utf8")) as T;

describe("committed public/data", () => {
  it("parses every JSON and keeps progress-index in sync", async () => {
    const places = await read<PlacesData>("places");
    const catalog = await read<CatalogData>("catalog");
    const index = await read<ProgressIndexData>("progress-index");
    expect(index).toEqual(buildProgressIndex(places, catalog));
    expect(Object.values(index.trackable).flat()).toHaveLength(2919);
    expect(index.trackable["native_region_banks"]).toHaveLength(14);
    expect(index.trackable["big_banks"]).toHaveLength(8);
    expect(index.trackable["native_region_payday_loans"]).toHaveLength(7);
    const treasureIds = places.treasureCategories ?? [];
    const categories = new Map(places.groups.flatMap((g) => g.categories).map((c) => [c.id, c]));
    expect(new Set(treasureIds).size).toBe(treasureIds.length);
    expect([...treasureIds].sort()).toEqual(treasureIds);
    let treasureTotal = 0;
    let indexedTreasureTotal = 0;
    for (const id of treasureIds) {
      const cat = categories.get(id);
      expect(cat, `unknown treasure category ${id}`).toBeDefined();
      expect(cat!.track && !cat!.hidden, `treasure category ${id} is not trackable`).toBe(true);
      treasureTotal += cat!.count;
      indexedTreasureTotal += index.trackable[id]?.length ?? 0;
    }
    expect(treasureTotal).toBe(996);
    expect(indexedTreasureTotal).toBe(996);
    expect(index.ownable).toHaveLength(6242);
    expect(new Set(index.ownable).size).toBe(index.ownable.length);
    const spec = JSON.parse(await readFile(join(root, "scripts/spec/places-groups.json"), "utf8")) as { gtavimapSnapshot: string };
    expect(places.snapshot).toBe(spec.gtavimapSnapshot);
  });

  it("keeps the committed search index in sync and within the size budget", async () => {
    const search = await read<SearchIndexData>("search-index");
    const built = buildSearchIndex({
      places: await read<PlacesData>("places"),
      catalog: await read<CatalogData>("catalog"),
      vehicles: await read<VehiclesData>("vehicles"),
      weapons: await read<WeaponsData>("weapons"),
      animals: await read<AnimalsData>("animals"),
      cheats: await read<CheatsData>("cheats"),
    });
    expect(search).toEqual(built);
    expect(Buffer.byteLength(JSON.stringify(search))).toBeLessThanOrEqual(2_000_000);
    expect(gzipSync(Buffer.from(JSON.stringify(search))).length).toBeLessThanOrEqual(400_000);
  });

  it("matches the committed asset manifest", async () => {
    const manifest = JSON.parse(
      await readFile(join(root, "scripts/spec/asset-manifest.json"), "utf8"),
    ) as {
      version: number;
      snapshot: string;
      data: Record<string, string>;
      images: Record<string, { count: number; sha256: string }>;
      tiles: { count: number; sha256: string };
    };
    const places = await read<PlacesData>("places");
    expect(manifest.version).toBe(1);
    expect(manifest.snapshot).toBe(places.snapshot);

    const dataFiles = (await readdir(join(root, "public/data")))
      .filter((name) => name.endsWith(".json"))
      .sort();
    expect(dataFiles).toHaveLength(13);
    expect(Object.keys(manifest.data).sort()).toEqual(dataFiles);
    for (const name of dataFiles) {
      const hash = createHash("sha256")
        .update(await readFile(join(root, "public/data", name)))
        .digest("hex");
      expect(manifest.data[name]).toBe(hash);
    }

    expect(
      Object.fromEntries(Object.entries(manifest.images).map(([dir, digest]) => [dir, digest.count])),
    ).toEqual({
      animals: 255,
      barber: 312,
      clothing: 442,
      tattoos: 790,
      vehicles: 585,
      watches: 66,
      weapons: 192,
    });
    expect(manifest.tiles.count).toBe(5125);
  });

  it("validates places schema, counts, and cross references", async () => {
    const places = await read<PlacesData>("places");
    const groupIds = new Set<string>();
    const catIds = new Set<string>();
    for (const g of places.groups) {
      expect(groupIds.has(g.id), `duplicate group ${g.id}`).toBe(false);
      groupIds.add(g.id);
      for (const c of g.categories) {
        expect(catIds.has(c.id), `duplicate category ${c.id}`).toBe(false);
        catIds.add(c.id);
        expect(c.count).toBe(places.points.filter((p) => p.c === c.id).length);
      }
    }
    const pointKeys = new Set<string>();
    for (const p of places.points) {
      expect(pointKeys.has(p.k), `duplicate point ${p.k}`).toBe(false);
      pointKeys.add(p.k);
      expect(catIds.has(p.c), `unknown category ${p.c}`).toBe(true);
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    }
    expect(places.points).toHaveLength(20342);
  });

  it("validates catalog IDs and current regression baselines", async () => {
    const catalog = await read<CatalogData>("catalog");
    const clothingIds = new Set(catalog.clothing.flatMap((c) => c.v.map((v) => v.id)));
    expect(catalog.clothing).toHaveLength(1464);
    const otherClothing = catalog.clothing.filter((c) => c.sub === "other").length;
    expect(otherClothing * 1464).toBeLessThanOrEqual(372 * 1464);
    expect(catalog.barber).toHaveLength(611);
    const otherBarber = catalog.barber.filter((b) => b.sub === "other").length;
    expect(otherBarber * 611).toBeLessThanOrEqual(202 * 611);
    expect(clothingIds.size).toBe(catalog.clothing.reduce((n, c) => n + c.v.length, 0));
    expect(catalog.tattoos).toHaveLength(560);
  });

  it("validates cross-file references and unique IDs", async () => {
    const places = await read<PlacesData>("places");
    const pointKeys = new Set(places.points.map((p) => p.k));
    const gangs = await read<GangsData>("gangs");
    for (const op of gangs.gangs.flatMap((g) => g.ops)) {
      if (op.place) expect(pointKeys.has(op.place), `gang place ${op.place}`).toBe(true);
    }
    const stores = await read<StoresData>("stores");
    for (const s of stores.stores) {
      if (s.place) expect(pointKeys.has(s.place), `store place ${s.place}`).toBe(true);
    }
    const story = await read<StoryData>("story");
    const missionIds = new Set(story.chapters.flatMap((c) => c.missions.map((m) => m.id)));
    const guide = await read<StoryGuideData>("story-guide");
    for (const item of guide.chapters.flatMap((c) => c.items)) {
      for (const id of item.missions ?? []) expect(missionIds.has(id), `guide mission ${id}`).toBe(true);
    }
    const vehicles = await read<VehiclesData>("vehicles");
    expect(new Set(vehicles.vehicles.map((v) => v.id)).size).toBe(vehicles.vehicles.length);
    const weapons = await read<WeaponsData>("weapons");
    expect(new Set(weapons.weapons.map((w) => w.id)).size).toBe(weapons.weapons.length);
    const animals = await read<AnimalsData>("animals");
    expect(new Set(animals.animals.map((a) => a.id)).size).toBe(animals.animals.length);
    const cheats = await read<CheatsData>("cheats");
    expect(new Set(cheats.cheats.map((c) => c.id)).size).toBe(cheats.cheats.length);
    const regions = await read<RegionsData>("regions");
    expect(regions.regions.length).toBeGreaterThan(0);
  });

  it("validates vehicle catalog counts and photo references", async () => {
    const vehicles = await read<VehiclesData>("vehicles");
    expect(vehicles.vehicles).toHaveLength(594);
    expect(new Set(vehicles.vehicles.map((v) => v.id)).size).toBe(vehicles.vehicles.length);
    expect({
      rare: vehicles.vehicles.filter((v) => v.cat === "rare").length,
      limited: vehicles.vehicles.filter((v) => v.cat === "limited").length,
      easter_egg: vehicles.vehicles.filter((v) => v.cat === "easter_egg").length,
      gang: vehicles.vehicles.filter((v) => v.cat === "gang").length,
      street: vehicles.vehicles.filter((v) => v.cat === "street" || v.alsoBase === true).length,
    }).toEqual({ rare: 212, limited: 41, easter_egg: 44, gang: 21, street: 279 });
    expect(vehicles.vehicles.filter((v) => v.alsoBase).map((v) => v.id).sort()).toEqual([
      "mercanblast", "rumpo", "swampblaster",
    ]);
    expect(vehicles.types).toHaveLength(19);
    expect(vehicles.vehicles.filter((v) => v.pic).length).toBe(593);
    expect(vehicles.vehicles.find((v) => v.id === "street-surfer")?.pic).toBeUndefined();

    const perType: Record<string, number> = {};
    for (const vehicle of vehicles.vehicles) {
      for (const type of vehicle.types) {
        perType[type] = (perType[type] ?? 0) + 1;
      }
    }
    expect(perType).toEqual({
      超跑: 35,
      跑车: 26,
      轿跑: 48,
      肌肉车: 75,
      轿车: 45,
      SUV: 43,
      越野: 17,
      皮卡: 44,
      厢式车: 25,
      房车: 6,
      卡车: 12,
      运输车: 6,
      作业车: 29,
      应急车: 7,
      军用: 8,
      摩托: 73,
      自行车: 13,
      水上: 49,
      飞行: 33,
    });
  });

  it("every generated weapon has acquisition metadata", async () => {
    const weapons = await read<WeaponsData>("weapons");
    expect(weapons.weapons).toHaveLength(192);
    for (const w of weapons.weapons) {
      expect(w.acq, w.id).toBeTruthy();
      expect(w.acq!.sources.length).toBeGreaterThan(0);
      if (w.acq!.kind === "buy" && w.acq!.price !== null && !w.acq!.sources.some((s) => s.startsWith("https://"))) {
        expect(w.acq!.sources).toContain("game:shop_items");
      }
    }
  });

  it("does not add visible duplicate coordinate groups", async () => {
    const places = await read<PlacesData>("places");
    const hidden = new Set(places.groups.flatMap((g) => g.categories.filter((c) => c.hidden).map((c) => c.id)));
    const duplicateKey = (c: string, x: number, y: number) => JSON.stringify([c, x, y]);
    const baseline = new Map<string, number>(
      (
        [
          ["atm_towables", -1063.6, -1473, 2],
          ["atm_towables", -1065.5, -1480.8, 2],
          ["atm_towables", -434.7, -522.7, 7],
          ["atm_towables", -435.8, -599.4, 7],
          ["landmark-unnamed", -1009, 2817, 2],
          ["landmark-unnamed", -25, 3602, 2],
          ["native_classified_casual_street", -647.2, 1179.8, 2],
          ["native_gun_stores", -2323.9, -3397.3, 2],
          ["native_keypad_safes", -1423.2, 7147.2, 2],
          ["native_keypad_safes", -1449.5, 796.4, 2],
          ["native_keypad_safes", -1450.3, 799.1, 2],
          ["native_keypad_safes", -2202.3, 7970.3, 2],
          ["native_keypad_safes", -588, 1091.4, 2],
          ["native_keypad_safes", -589.3, 1088.9, 2],
          ["native_mod_shops", -1155.3, -127.2, 2],
          ["native_mod_shops", -3087.8, -6609.7, 2],
          ["native_reading_collectibles", -628.3, 1919.5, 2],
          ["native_region_thrift", -6366.4, 2774.5, 2],
          ["native_shops", -203.5, 397.5, 2],
          ["native_shops", -2323.9, -3397.3, 2],
          ["native_world_atms", -80.5, 3039.4, 2],
          ["native_world_atms", 1373.4, 225.9, 3],
          ["native_world_basketball_hoops", -2346.2, -5527.3, 2],
        ] as const
      ).map(([c, x, y, count]): [string, number] => [duplicateKey(c, x, y), count]),
    );
    expect(baseline.size).toBe(23);
    const groups = new Map<string, number>();
    for (const p of places.points) {
      if (hidden.has(p.c)) continue;
      const key = duplicateKey(p.c, p.x, p.y);
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    for (const [key, count] of groups) {
      if (count <= 1) continue;
      const allowed = baseline.get(key);
      expect(allowed, `unexpected duplicate group ${key}`).toBeDefined();
      expect(count, `duplicate group grew: ${key}`).toBeLessThanOrEqual(allowed!);
    }
  });
});
