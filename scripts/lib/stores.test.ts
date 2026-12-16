import { describe, expect, it } from "vitest";
import type { PlaceGroup, PlacePoint } from "../../src/data/types.ts";
import { buildStores } from "./stores.ts";
import { buildTextDict } from "./text.ts";

const dict = buildTextDict([["a", "Hats"]], [["a", "帽子"]]);
const groups: PlaceGroup[] = [
  {
    id: "style",
    en: "Style",
    zh: "风格",
    color: "#000000",
    defaultOn: false,
    categories: [{ id: "stores", en: "Stores", zh: "店", count: 2, track: false }],
  },
];
const points: PlacePoint[] = [
  { k: "far", c: "stores", n: "远店", x: 100, y: 0, s: "gtavimap" },
  { k: "near", c: "stores", n: "近店", x: 10, y: 0, s: "gtavimap" },
  { k: "tie", c: "stores", n: "同距", x: -10, y: 0, s: "gtavimap" },
  { k: "other", c: "elsewhere", n: "别处", x: 0, y: 0, s: "gtavimap" },
];
const spec = {
  menuSets: ["M1"],
  types: [{ id: "Clothing" }],
  placeGroup: "style",
  placeMaxDistance: 50,
  catZh: { Shoes: "鞋子" },
  unnamedPattern: "^Clothing \\(.+\\)$",
  unnamedBrand: "未命名服装店",
};

const shop = (over: object) => ({
  name: "Shop",
  shop_id: "s1",
  shop_type: "Clothing",
  x: 0,
  y: 0.04,
  stock_categories: ["Hats", "Shoes"],
  stock_menus_by_type: ["M1"],
  ...over,
});

describe("buildStores", () => {
  const run = (rows: object[]) =>
    buildStores(rows as never, groups, points, spec, (x) => (x === 0 ? "Beach" : null), dict).stores;

  it("filters by type, position and menu set", () => {
    const out = run([
      shop({ shop_id: "ok" }),
      shop({ shop_id: "type", shop_type: "Ammunation" }),
      shop({ shop_id: "nopos", x: null }),
      shop({ shop_id: "menu", stock_menus_by_type: ["M9"] }),
      shop({ shop_id: "nomenu", stock_menus_by_type: null }),
    ]);
    expect(out.map((s) => s.id)).toEqual(["ok"]);
  });

  it("picks the nearest style point within the limit, first on ties", () => {
    expect(run([shop({})])[0]).toMatchObject({ place: "near", zh: "近店" });
    expect(run([shop({ x: -10 })])[0].place).toBe("tie");
    expect(run([shop({ x: 500, name: "Hats" })])[0]).toMatchObject({ place: null, zh: "帽子", brand: "帽子" });
    expect(run([shop({ name: "Clothing (Foo)" })])[0].brand).toBe("未命名服装店");
  });

  it("translates shelf categories and adds the district", () => {
    const [s] = run([shop({})]);
    expect(s.cats).toEqual(["帽子", "鞋子"]);
    expect(s).toMatchObject({ x: 0, y: 0, a: "Beach", type: "Clothing" });
    expect("a" in run([shop({ x: 500 })])[0]).toBe(false);
  });
});
