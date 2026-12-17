import { describe, expect, it } from "vitest";
import type { CatalogData, PlacesData } from "../../src/data/types.ts";
import { buildProgressIndex } from "./progressIndex.ts";

const places: PlacesData = {
  snapshot: "2026-12-16",
  groups: [
    {
      id: "exploration",
      en: "Exploration",
      zh: "探索",
      color: "#111111",
      defaultOn: true,
      categories: [
        { id: "tracked", en: "Tracked", zh: "可追踪", count: 3, track: true },
        { id: "untracked", en: "Untracked", zh: "不可追踪", count: 2, track: false },
        { id: "hidden", en: "Hidden", zh: "隐藏", count: 1, track: false, hidden: true },
      ],
    },
  ],
  points: [
    { k: "t1", c: "tracked", n: "A", x: 0, y: 0, s: "gtavimap" },
    { k: "t2", c: "tracked", n: "B", x: 0, y: 0, s: "gtavimap", tr: false },
    { k: "u1", c: "untracked", n: "C", x: 0, y: 0, s: "gtavimap", tr: true },
    { k: "u2", c: "untracked", n: "D", x: 0, y: 0, s: "gtavimap" },
    { k: "h1", c: "hidden", n: "E", x: 0, y: 0, s: "gtavimap" },
    { k: "t3", c: "tracked", n: "F", x: 0, y: 0, s: "gtavimap" },
  ],
};

const catalog: CatalogData = {
  build: "1.0.2.1",
  clothing: [
    { id: "c1", en: "C1", zh: "C1", sec: "tops", sub: "other", v: [
      { id: "v1", en: "", zh: "", p: null, ch: null },
      { id: "v2", en: "", zh: "", p: null, ch: null },
    ] },
  ],
  barber: [
    { id: "b1", en: "B1", zh: "B1", cat: "hair", sub: "other", p: null, ch: null },
  ],
  tattoos: [
    { id: "t1", en: "T1", zh: "T1", part: "other", v: [
      { id: "tv1", type: null, p: 1 },
      { id: "tv2", type: "Outline", p: 2 },
    ] },
  ],
};

describe("buildProgressIndex", () => {
  it("keeps trackable points in source order and honors tr overrides", () => {
    expect(buildProgressIndex(places, catalog)).toEqual({
      snapshot: "2026-12-16",
      trackable: {
        tracked: ["t1", "t3"],
        untracked: ["u1"],
      },
      ownable: ["v1", "v2", "b1", "tv1", "tv2"],
    });
  });

  it("omits categories with no trackable points", () => {
    const out = buildProgressIndex(
      { ...places, points: places.points.filter((p) => p.c !== "hidden" && p.c !== "tracked" && p.c !== "untracked") },
      catalog,
    );
    expect(out.trackable).toEqual({});
  });
});
