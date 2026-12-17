import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type {
  AnimalsData, CatalogData, CheatsData, GangsData, PlacesData, ProgressIndexData,
  RegionsData, StoresData, StoryData, StoryGuideData, VehiclesData, WeaponsData,
} from "../../src/data/types.ts";
import { buildProgressIndex } from "./progressIndex.ts";

const root = join(import.meta.dirname, "../..");
const read = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(join(root, "public/data", `${name}.json`), "utf8")) as T;

describe("committed public/data", () => {
  it("parses every JSON and keeps progress-index in sync", async () => {
    const places = await read<PlacesData>("places");
    const catalog = await read<CatalogData>("catalog");
    const index = await read<ProgressIndexData>("progress-index");
    expect(index).toEqual(buildProgressIndex(places, catalog));
    expect(Object.values(index.trackable).flat()).toHaveLength(2506);
    expect(index.ownable).toHaveLength(6242);
    const spec = JSON.parse(await readFile(join(root, "scripts/spec/places-groups.json"), "utf8")) as { gtavimapSnapshot: string };
    expect(places.snapshot).toBe(spec.gtavimapSnapshot);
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

  it("does not add visible duplicate coordinate groups", async () => {
    const places = await read<PlacesData>("places");
    const hidden = new Set(places.groups.flatMap((g) => g.categories.filter((c) => c.hidden).map((c) => c.id)));
    const groups = new Map<string, number>();
    for (const p of places.points) {
      if (hidden.has(p.c)) continue;
      const key = `${p.c}\0${p.x}\0${p.y}`;
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    const duplicates = [...groups.values()].filter((n) => n > 1);
    expect(duplicates).toHaveLength(23);
  });
});
