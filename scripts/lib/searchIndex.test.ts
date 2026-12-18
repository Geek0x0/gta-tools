import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type {
  AnimalsData, CatalogData, CheatsData, PlacesData, SearchIndexData, VehiclesData, WeaponsData,
} from "../../src/data/types.ts";
import { buildSearchIndex } from "./searchIndex.ts";

const root = join(import.meta.dirname, "../..");
const read = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(join(root, "public/data", `${name}.json`), "utf8")) as T;

describe("buildSearchIndex", () => {
  it("builds the committed index counts, exclusions, routes, and size budget", async () => {
    const places = await read<PlacesData>("places");
    const catalog = await read<CatalogData>("catalog");
    const vehicles = await read<VehiclesData>("vehicles");
    const weapons = await read<WeaponsData>("weapons");
    const animals = await read<AnimalsData>("animals");
    const cheats = await read<CheatsData>("cheats");
    const index = buildSearchIndex({ places, catalog, vehicles, weapons, animals, cheats });

    expect(index.version).toBe(1);
    expect(index.snapshot).toBe(places.snapshot);
    expect(index.docs).toHaveLength(14_931);
    const counts = Object.fromEntries(
      ["p", "c", "l", "b", "t", "v", "w", "a", "x"].map((type) => [
        type,
        index.docs.filter((doc) => doc[0] === type).length,
      ]),
    );
    expect(counts).toEqual({ p: 10_976, c: 217, l: 1_464, b: 611, t: 560, v: 594, w: 192, a: 255, x: 62 });

    const routes = index.docs.map((doc) => doc[4]);
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes.filter((route) => route.startsWith("/catalog/watches?item="))).toHaveLength(22);
    expect(routes.filter((route) => route.startsWith("/catalog/clothing?item="))).toHaveLength(1_442);
    expect(routes.some((route) => route.includes("equipment"))).toBe(false);

    const hiddenCats = new Set(
      places.groups.flatMap((group) => group.categories.filter((cat) => cat.hidden).map((cat) => cat.id)),
    );
    const hiddenRoutes = index.docs.filter((doc) => doc[0] === "c" && hiddenCats.has(decodeURIComponent(doc[4].split("=")[1] ?? "")));
    expect(hiddenRoutes).toHaveLength(0);
    expect(index.docs.every((doc) => doc[4].startsWith("/") && !doc[4].includes("://"))).toBe(true);

    const raw = Buffer.byteLength(JSON.stringify(index));
    const gz = gzipSync(Buffer.from(JSON.stringify(index))).length;
    expect(raw).toBeLessThanOrEqual(2_000_000);
    expect(gz).toBeLessThanOrEqual(400_000);
  });

  it("keeps hidden categories and their points out, and joins aliases once", async () => {
    const places: PlacesData = {
      snapshot: "2026-12-16",
      groups: [
        {
          id: "g1", en: "Group", zh: "组", color: "#fff", defaultOn: true,
          categories: [
            { id: "visible", en: "Visible", zh: "可见", count: 1, track: true },
            { id: "hidden", en: "Hidden", zh: "隐藏", count: 1, track: false, hidden: true },
          ],
        },
      ],
      points: [
        { k: "v1", c: "visible", n: "保险箱", e: "Safe", x: 0, y: 0, s: "gtavimap" },
        { k: "h1", c: "hidden", n: "隐藏点", e: "Hidden Point", x: 0, y: 0, s: "gtavimap" },
      ],
    };
    const catalog: CatalogData = {
      build: "test",
      clothing: [{
        id: "c1", en: "Test Shirt", zh: "测试衬衫", sec: "tops", sub: "t-shirts",
        v: [{ id: "v1", en: "Red", zh: "红色", p: 10, ch: null }, { id: "v2", en: "Red", zh: "红色", p: 20, ch: null }],
      }],
      barber: [],
      tattoos: [],
    };
    const empty = { vehicles: [] } as unknown as VehiclesData;
    const weapons = { weapons: [], equipment: [] } as WeaponsData;
    const animals = { animals: [] } as AnimalsData;
    const cheats = { cheats: [] } as CheatsData;
    const index = buildSearchIndex({ places, catalog, vehicles: empty, weapons, animals, cheats });

    expect(index.docs.map((doc) => doc[0])).toEqual(["c", "p", "l"]);
    expect(index.docs.some((doc) => doc[1] === "隐藏点")).toBe(false);
    expect(index.docs.find((doc) => doc[0] === "l")?.[5]).toBe("红色\nRed");
  });
});
