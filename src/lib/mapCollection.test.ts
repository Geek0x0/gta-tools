import { describe, expect, it } from "vitest";
import type { PlacePoint } from "../data/types";
import type { PlaceIndex } from "./places";
import { parsePointKeys, resolveMapCollection } from "./mapCollection";

const point = (k: string, c: string): PlacePoint => ({ k, c, n: k, x: 0, y: 0, s: "gtavimap" });
const p1 = point("p1", "cat1");
const p2 = point("p2", "cat1");
const p3 = point("p3", "cat2");
const index: PlaceIndex = {
  pointByKey: new Map([p1, p2, p3].map((p) => [p.k, p])),
  pointsByCat: new Map([["cat1", [p1, p2]], ["cat2", [p3]]]),
  catMeta: new Map([
    ["cat1", { zh: "类别一", en: "Cat 1", color: "#fff", track: false, groupId: "g" }],
    ["cat2", { zh: "类别二", en: "Cat 2", color: "#fff", track: false, groupId: "g" }],
    ["empty", { zh: "空类别", en: "Empty", color: "#fff", track: false, groupId: "g" }],
  ]),
  trackableByCat: new Map(),
};

describe("parsePointKeys", () => {
  it("splits, trims, drops empties and dedupes", () => {
    expect(parsePointKeys(" p1, p2,,p1 , p3 ")).toEqual(["p1", "p2", "p3"]);
    expect(parsePointKeys(null)).toEqual([]);
  });
});

describe("resolveMapCollection", () => {
  it("respects route and place priority", () => {
    expect(resolveMapCollection({ route: "cat1", points: "p1,p2" }, index)).toBeNull();
    expect(resolveMapCollection({ place: "p1", points: "p1,p2" }, index)).toBeNull();
    expect(resolveMapCollection({ route: "missing", place: "missing", points: "p2,p1" }, index)?.points.map((p) => p.k)).toEqual(["p2", "p1"]);
  });

  it("resolves specific points in order, ignoring unknown and duplicates", () => {
    const r = resolveMapCollection({ points: "p2,missing,p1,p2" }, index);
    expect(r?.kind).toBe("points");
    expect(r?.categoryId).toBeNull();
    expect(r?.points.map((p) => p.k)).toEqual(["p2", "p1"]);
    expect(resolveMapCollection({ points: "p1" }, index)?.points.map((p) => p.k)).toEqual(["p1"]);
  });

  it("treats a present but invalid points list as no collection", () => {
    expect(resolveMapCollection({ points: "missing", cat: "cat1" }, index)).toBeNull();
  });

  it("resolves categories with points and ignores unknown or empty categories", () => {
    const r = resolveMapCollection({ cat: "cat1" }, index);
    expect(r?.kind).toBe("category");
    expect(r?.categoryId).toBe("cat1");
    expect(r?.points.map((p) => p.k)).toEqual(["p1", "p2"]);
    expect(resolveMapCollection({ cat: "missing" }, index)).toBeNull();
    expect(resolveMapCollection({ cat: "empty" }, index)).toBeNull();
  });

  it("returns null when no collection parameter is present", () => {
    expect(resolveMapCollection({}, index)).toBeNull();
  });
});
