import { describe, expect, it } from "vitest";
import { areaToZh, buildPlaces } from "./places.ts";
import type { LandmarkCategory, PlacesSpec, RawDatasetCategory } from "./places.ts";
import { buildTextDict } from "./text.ts";

const dict = buildTextDict(
  [
    ["a", "Beach Town"],
    ["b", "Sunny Pier"],
  ],
  [
    ["a", "海滩镇"],
    ["b", "阳光码头"],
  ],
);

const spec: PlacesSpec = {
  gtavimapSnapshot: "2026-01-01",
  groups: [
    { id: "exploration", color: "#111111", defaultOn: true },
    { id: "vehicles", color: "#444444", defaultOn: false },
    { id: "empty", color: "#222222", defaultOn: false },
    { id: "landmarks", en: "Landmarks", zh: "地标", color: "#333333", defaultOn: false },
  ],
  landmarkCategories: { sights: "景点" },
};

const en = {
  "base.exploration.name": "Exploration",
  "base.vehicles.name": "Vehicles",
  "base.empty.name": "Empty",
  "base.shards.name": "Shards",
  "base.shards.marker_name": "Shard",
  "base.doors.name": "Doors",
  "base.cards.name": "Cards",
  "base.stunts.name": "Stunts",
  "base.cat_b.name": "Category B",
  "base.own.name": "Own Name",
  "base.sj.name": "Stunt Jump",
  "base.pier.name": "Sunny Pier",
  "base.stuff.desc": "English desc",
  "base.own2.hint": "English hint",
  "base.item_label": "unused",
};
const zh = {
  "base.exploration.name": "探索",
  "base.vehicles.name": "载具",
  "base.shards.name": "碎片",
  "base.doors.name": "门",
  "base.cards.name": "卡牌",
  "base.stunts.name": "特技",
  "base.own.name": "自有名称",
  "base.stuff.desc": "中文描述",
  "base.lbl.zh": "中文挑战",
};

const landmarks: LandmarkCategory[] = [
  {
    slug: "sights",
    name: "Sights",
    items: [
      { key: "lm1", name: "Sunny Pier", x: 100, y: 100, area: "Beach Town, Vice County" },
      { key: "lm2", name: "Unknown Place", x: 5000, y: 5000, area: null },
    ],
  },
];

function run(dataset: RawDatasetCategory[][], vehicleNames?: string[]) {
  return buildPlaces({ datasets: dataset, landmarks, en, zh, spec, dict, vehicleNames });
}

const shards: RawDatasetCategory = {
  key: "shards",
  group: "exploration",
  collectible: true,
  i18nKey: "shards",
  markers: [
    { key: "own", x: 120.04, y: 99.96 },
    { key: "pier", x: 5000, y: 0 },
    { key: "hidden", x: 0, y: 0, hidden: true },
    { key: "own2", x: 1000, y: 1000, doorCode: "1234", screenshot: ["a.webp", "b.webp"], collectible: false },
    { key: "stuff", x: 100, y: 100, collectible: true, screenshot: "single.webp" },
    {
      key: "cl",
      x: 0,
      y: 1000,
      checklist: [{ items: [{ labelI18nKey: "base.lbl.zh" }, { label: "Plain label" }, {}] }],
    },
  ],
};

const doors: RawDatasetCategory = {
  key: "doors",
  group: "exploration",
  collectible: false,
  markers: [{ key: "d1", x: 10, y: 10 }],
};

const cards: RawDatasetCategory = {
  key: "cards",
  group: "exploration",
  collectible: false,
  markers: [{ key: "c1", x: 20, y: 20 }],
};

const stunts: RawDatasetCategory = {
  key: "stunts",
  group: "exploration",
  collectible: false,
  markers: [{ key: "s1", x: 30, y: 30 }],
};

describe("buildPlaces", () => {
  const data = run([
    [shards, { key: "vehicles_x", group: "native_vehicle_foo", markers: [{ key: "v", x: 0, y: 0 }] }],
    [{ key: "cat_b", group: "exploration", markers: [{ key: "hiddenonly", x: 0, y: 0, hidden: true }] }],
  ]);
  const point = (k: string) => data.points.find((p) => p.k === k)!;

  it("keeps spec order, drops empty groups and skips unmatched vehicle groups and hidden non-vehicle markers", () => {
    expect(data.groups.map((g) => g.id)).toEqual(["exploration", "landmarks"]);
    expect(data.snapshot).toBe("2026-01-01");
    expect(data.groups[0]).toMatchObject({ en: "Exploration", zh: "探索", defaultOn: true });
    expect(data.groups[0].categories).toEqual([
      { id: "shards", en: "Shards", zh: "碎片", count: 5, track: true },
    ]);
    expect(data.points.some((p) => p.k === "hidden" || p.k === "v")).toBe(false);
  });

  it("falls back from own zh to dictionary, own en and the category marker name", () => {
    expect(point("own")).toMatchObject({ n: "自有名称", e: "Own Name", x: 120, y: 100 });
    expect(point("stuff")).toMatchObject({ n: "碎片", e: "Shard" });
    expect(point("pier")).toMatchObject({ n: "阳光码头", e: "Sunny Pier" });
  });

  it("looks up the district within 400 m, reversed and joined", () => {
    expect(point("own").a).toBe("Vice County \u00b7 海滩镇");
    expect(point("own2").a).toBeUndefined();
  });

  it("fills description, hint, code, checklist and screenshot", () => {
    expect(point("stuff")).toMatchObject({ d: "中文描述", p: "https://jeanropke.github.io/GTAVIMap/single.webp" });
    expect(point("own2")).toMatchObject({
      h: "English hint",
      code: "1234",
      p: "https://jeanropke.github.io/GTAVIMap/a.webp",
    });
    expect(point("cl").cl).toEqual(["中文挑战", "Plain label"]);
  });

  it("sets tr only when the marker differs from its category", () => {
    expect(point("own2").tr).toBe(false);
    expect(point("stuff").tr).toBeUndefined();
  });

  it("adds landmarks with dictionary names", () => {
    const sights = data.groups[1].categories[0];
    expect(sights).toEqual({ id: "sights", en: "Sights", zh: "景点", count: 2, track: false });
    expect(point("lm1")).toMatchObject({ n: "阳光码头", e: "Sunny Pier", s: "gtadb", a: "Vice County \u00b7 海滩镇" });
    expect(point("lm2")).toMatchObject({ n: "Unknown Place", s: "gtadb" });
    expect("e" in point("lm2")).toBe(false);
  });

  it("maps catalog-matched native vehicle categories into vehicles and keeps hidden spawn markers", () => {
    const vehicleEn = {
      ...en,
      "base.native_vehicle_model_test.name": "Test Car",
      "base.contact.name": "Contact",
    };
    const vehicleZh = {
      ...zh,
      "base.native_vehicle_model_test.name": "测试车",
      "base.contact.name": "联系人",
    };
    const data = buildPlaces({
      datasets: [
        [
          {
            key: "native_vehicle_model_test",
            group: "native_vehicle_cars_test",
            markers: [
              { key: "v1", x: 1, y: 2 },
              { key: "v2", x: 3, y: 4, hidden: true },
            ],
          },
          {
            key: "native_vehicle_model_unmatched",
            group: "native_vehicle_cars_test",
            markers: [{ key: "vx", x: 0, y: 0 }],
          },
          {
            key: "contact",
            group: "vehicles",
            collectible: true,
            markers: [{ key: "c1", x: 5, y: 6, hidden: true, name: "Hidden Car", nameZh: "隐藏车", desc: "desc" }],
          },
        ],
      ],
      landmarks,
      en: vehicleEn,
      zh: vehicleZh,
      spec,
      dict,
      vehicleNames: ["Test Car"],
    });
    const vehicles = data.groups.find((g) => g.id === "vehicles")!;
    expect(vehicles.categories).toEqual([
      { id: "native_vehicle_model_test", en: "Test Car", zh: "测试车", count: 2, track: false, hidden: true },
      { id: "contact", en: "Contact", zh: "联系人", count: 1, track: true },
    ]);
    expect(data.points.find((p) => p.k === "v1")).toMatchObject({ n: "测试车", e: "Test Car" });
    expect(data.points.some((p) => p.k === "v2")).toBe(true);
    expect(data.points.find((p) => p.k === "c1")).toMatchObject({ n: "隐藏车", e: "Hidden Car", d: "desc" });
    expect(data.points.some((p) => p.k === "vx")).toBe(false);
  });

  it("throws for an unknown group or a missing category name", () => {
    expect(() => run([[{ key: "x", group: "nope", markers: [{ key: "m", x: 0, y: 0 }] }]])).toThrow(/not in spec/);
    expect(() =>
      run([[{ key: "x", group: "exploration", markers: [{ key: "m", x: 0, y: 0 }] }]]),
    ).toThrow(/no name for category/);
  });

  it("force-tracks categories listed in the spec", () => {
    const places = buildPlaces({
      datasets: [[doors, shards]],
      landmarks,
      en,
      zh,
      spec: { ...spec, trackCategories: ["doors"] },
      dict,
    });
    const cat = places.groups.flatMap((g) => g.categories).find((c) => c.id === "doors")!;
    expect(cat.track).toBe(true);
  });

  it("rejects unknown track and treasure ids", () => {
    expect(() =>
      buildPlaces({ datasets: [[doors]], landmarks, en, zh, spec: { ...spec, trackCategories: ["nope"] }, dict }),
    ).toThrow(/unknown track category "nope"/);
    expect(() =>
      buildPlaces({
        datasets: [[shards]],
        landmarks,
        en,
        zh,
        spec: { ...spec, treasure: { categories: ["nope"] } },
        dict,
      }),
    ).toThrow(/unknown treasure category "nope"/);
    expect(() =>
      buildPlaces({
        datasets: [[shards]],
        landmarks,
        en,
        zh,
        spec: { ...spec, treasure: { groups: ["nope"] } },
        dict,
      }),
    ).toThrow(/unknown treasure group "nope"/);
  });

  it("resolves treasure groups and categories into a sorted flat list", () => {
    const places = buildPlaces({
      datasets: [[shards, cards, stunts]],
      landmarks,
      en,
      zh,
      spec: {
        ...spec,
        trackCategories: ["cards", "stunts"],
        treasure: { groups: ["exploration"], categories: ["stunts"] },
      },
      dict,
    });
    expect(places.treasureCategories).toEqual(["cards", "shards", "stunts"]);
  });

  it("rejects treasure categories that are not trackable", () => {
    expect(() =>
      buildPlaces({
        datasets: [[doors]],
        landmarks,
        en,
        zh,
        spec: { ...spec, treasure: { categories: ["doors"] } },
        dict,
      }),
    ).toThrow(/treasure category "doors" is not trackable/);
  });
});

describe("areaToZh", () => {
  it("translates each part and reverses the order", () => {
    expect(areaToZh("Beach Town, Sunny Pier, Elsewhere", dict)).toBe("Elsewhere \u00b7 阳光码头 \u00b7 海滩镇");
  });
});
