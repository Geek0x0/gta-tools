import { describe, expect, it } from "vitest";
import type { PlacePoint, PlacesData } from "../data/types";
import type { PlaceIndex } from "./places";
import { mapSearchCandidates, searchPlaces } from "./placeSearch";

const pt = (k: string, c: string, n: string, e?: string): PlacePoint => ({ k, c, n, e, x: 0, y: 0, s: "gtavimap" });
const p1 = pt("p1", "cat1", "保险箱", "Safe");
const p2 = pt("p2", "cat2", "特技跳跃", "Stunt Jump");
const p3 = pt("p3", "cat2", "另一处特技", "Another Stunt");
const index: PlaceIndex = {
  pointByKey: new Map([p1, p2, p3].map((p) => [p.k, p])),
  pointsByCat: new Map([["cat1", [p1]], ["cat2", [p2, p3]]]),
  catMeta: new Map([
    ["cat1", { zh: "保险箱", en: "Safes", color: "#fff", track: true, groupId: "g" }],
    ["cat2", { zh: "特技", en: "Stunts", color: "#fff", track: true, groupId: "g" }],
  ]),
  trackableByCat: new Map(),
};
const places: PlacesData = { snapshot: "2026-12-16", groups: [], points: [p1, p2, p3] };

describe("searchPlaces", () => {
  it("returns nothing for empty or whitespace queries", () => {
    expect(searchPlaces(places.points, index, "")).toEqual([]);
    expect(searchPlaces(places.points, index, "   ")).toEqual([]);
  });

  it("matches Chinese and English point names and category names case-insensitively", () => {
    expect(searchPlaces(places.points, index, "保险箱").map((p) => p.k)).toEqual(["p1"]);
    expect(searchPlaces(places.points, index, "  SAFE ").map((p) => p.k)).toEqual(["p1"]);
    expect(searchPlaces(places.points, index, "stunts").map((p) => p.k)).toEqual(["p2", "p3"]);
    expect(searchPlaces(places.points, index, "特技").map((p) => p.k)).toEqual(["p2", "p3"]);
  });

  it("preserves candidate order, respects limit and only searches the passed points", () => {
    expect(searchPlaces([p3, p2], index, "stunt").map((p) => p.k)).toEqual(["p3", "p2"]);
    expect(searchPlaces([p2], index, "保险箱")).toEqual([]);
    const many = Array.from({ length: 35 }, (_, i) => pt(`m${i}`, "cat1", `目标 ${i}`));
    expect(searchPlaces(many, index, "目标")).toHaveLength(30);
    expect(searchPlaces(many, index, "目标", 2)).toHaveLength(2);
  });
});

describe("mapSearchCandidates", () => {
  it("uses all points normally, category points in route mode, and collection points in collection mode", () => {
    expect(mapSearchCandidates(places, index, null, null, true, new Set(["p1"])).map((p) => p.k)).toEqual(["p1", "p2", "p3"]);
    expect(mapSearchCandidates(places, index, "cat2", null, false, new Set(["p2"])).map((p) => p.k)).toEqual(["p2", "p3"]);
    expect(mapSearchCandidates(places, index, "cat2", null, true, new Set(["p2"])).map((p) => p.k)).toEqual(["p3"]);
    expect(mapSearchCandidates(places, index, "cat2", [p1], true, new Set(["p1"])).map((p) => p.k)).toEqual(["p1"]);
  });
});
