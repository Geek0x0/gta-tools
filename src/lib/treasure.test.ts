import { describe, expect, it } from "vitest";
import type { PlacePoint, PlacesData } from "../data/types";
import type { PlaceIndex } from "./places";
import { treasureProgress } from "./treasure";

function point(k: string, c: string): PlacePoint {
  return { k, c, n: k, x: 0, y: 0, s: "gtavimap" };
}

const places = {
  snapshot: "2026-12-16",
  groups: [],
  points: [point("a", "safes"), point("b", "safes"), point("c", "doors")],
  treasureCategories: ["doors", "safes"],
} satisfies PlacesData;

const index = {
  pointByKey: new Map(),
  pointsByCat: new Map(),
  catMeta: new Map(),
  trackableByCat: new Map([
    ["safes", [places.points[0], places.points[1]]],
    ["doors", [places.points[2]]],
    ["cards", []],
  ]),
} as unknown as PlaceIndex;

describe("treasure progress", () => {
  it("counts treasure categories and found keys", () => {
    expect(treasureProgress(places, index, ["a", "c", "zzz"])).toEqual({
      categories: ["doors", "safes"],
      done: 2,
      total: 3,
    });
  });

  it("returns an empty set without treasure categories", () => {
    expect(treasureProgress({ ...places, treasureCategories: undefined }, index, ["a"])).toEqual({
      categories: [],
      done: 0,
      total: 0,
    });
  });

  it("dedupes repeated treasure category ids", () => {
    const duplicated = {
      ...places,
      treasureCategories: ["doors", "safes", "doors"],
    } satisfies PlacesData;
    expect(treasureProgress(duplicated, index, ["a", "c"])).toEqual({
      categories: ["doors", "safes"],
      done: 2,
      total: 3,
    });
  });

  it("recomputes done as found grows and keeps it within the total", () => {
    const none = treasureProgress(places, index, []);
    expect(none).toEqual({ categories: ["doors", "safes"], done: 0, total: 3 });
    const partial = treasureProgress(places, index, ["a"]);
    expect(partial).toEqual({ categories: ["doors", "safes"], done: 1, total: 3 });
    const all = treasureProgress(places, index, ["a", "b", "c", "zzz"]);
    expect(all).toEqual({ categories: ["doors", "safes"], done: 3, total: 3 });
    expect(all.done).toBeLessThanOrEqual(all.total);
  });

  it("counts nothing for a treasure category missing from the index", () => {
    const withMissing = {
      ...places,
      treasureCategories: ["doors", "missing"],
    } satisfies PlacesData;
    expect(treasureProgress(withMissing, index, ["a", "c"])).toEqual({
      categories: ["doors", "missing"],
      done: 1,
      total: 1,
    });
  });

  it("excludes non-treasure categories that have trackable points", () => {
    const withCards = {
      ...index,
      trackableByCat: new Map(index.trackableByCat).set("cards", [point("d", "cards")]),
    } as unknown as PlaceIndex;
    expect(treasureProgress(places, withCards, ["a", "c", "d"])).toEqual({
      categories: ["doors", "safes"],
      done: 2,
      total: 3,
    });
  });
});
