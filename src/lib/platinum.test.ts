/// <reference types="node" />
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { PlaceCategory, PlacePoint, PlacesData } from "../data/types.ts";
import { PLATINUM_REQUIREMENTS } from "../data/platinum.ts";
import type { PlatinumRequirement } from "../data/platinum.ts";
import { buildPlaceIndex } from "./places.ts";
import { evaluateAuto, platinumProgress } from "./platinum.ts";

const cat = (id: string, n: number, track = true): PlaceCategory => ({ id, en: id, zh: id, count: n, track });
const group = (id: string, categories: PlaceCategory[]) =>
  ({ id, en: id, zh: id, color: "#fff", defaultOn: true, categories });
const points = (id: string, n: number): PlacePoint[] =>
  Array.from({ length: n }, (_, i) => ({ k: `${id}-${i}`, c: id, n: id, x: i, y: i } as PlacePoint));

const places = {
  snapshot: "test",
  groups: [
    group("stunts", [cat("s1", 2), cat("s2", 3)]),
    group("cards", [cat("c1", 2), cat("c2", 1), cat("c3", 2)]),
    group("misc", [cat("solo", 4), cat("off", 3, false)]),
  ],
  points: [
    ...points("s1", 2), ...points("s2", 3),
    ...points("c1", 2), ...points("c2", 1), ...points("c3", 2), ...points("solo", 4), ...points("off", 3),
  ],
} as unknown as PlacesData;
const index = buildPlaceIndex(places);
const found = {
  "s1-0": true, "s1-1": true, "s2-0": true, "s2-1": true, "s2-2": true,
  "c1-0": true, "c1-1": true, "c3-0": true, "solo-0": true, "off-0": true,
} as Record<string, true>;
const req = (auto?: PlatinumRequirement["auto"], target = 10): PlatinumRequirement =>
  ({ id: "x", group: "story", zh: "x", en: "x", unit: "count", target, auto });

it("counts categories, group, card sets, and per-category caps", () => {
  expect(evaluateAuto(req({ kind: "categories", ids: ["solo"] }), places, index, found)).toBe(1);
  expect(evaluateAuto(req({ kind: "group", groupId: "stunts" }), places, index, found)).toBe(5);
  expect(evaluateAuto(req({ kind: "cardSets", groupId: "cards" }), places, index, found)).toBe(1);
  expect(
    evaluateAuto(req({ kind: "categories", ids: ["s1", "s2"], perCategoryTarget: 1 }), places, index, found),
  ).toBe(2);
});

it("counts only trackable points and only fully found card sets", () => {
  expect(evaluateAuto(req({ kind: "categories", ids: ["off"] }), places, index, found)).toBe(0);
  expect(evaluateAuto(req({ kind: "group", groupId: "misc" }), places, index, found)).toBe(1);
  expect(evaluateAuto(req({ kind: "cardSets", groupId: "cards" }), places, index, found)).toBe(1);
});

const realPlaces = JSON.parse(
  readFileSync(new URL("../../public/data/places.json", import.meta.url), "utf8"),
) as PlacesData;
const realIndex = buildPlaceIndex(realPlaces);
const realFound: Record<string, true> = {};
for (const point of realPlaces.points) {
  if (point.tr ?? realIndex.catMeta.get(point.c)?.track) realFound[point.k] = true;
}

it.each([
  ["bank-jobs", 22],
  ["payday", 7],
  ["underwater", 33],
  ["flamingos", 125],
  ["stunts", 397],
  ["waink", 108],
  ["basketball", 101],
  ["meditations", 11],
  ["card-sets", 18],
])("evaluates real data for %s as %i", (id, expected) => {
  const requirement = PLATINUM_REQUIREMENTS.find((r) => r.id === id);
  expect(requirement).toBeDefined();
  expect(evaluateAuto(requirement!, realPlaces, realIndex, realFound)).toBe(expected);
});

it("clamps manual, takes max, and reports completion", () => {
  const requirements = [
    req(undefined, 1),
    req({ kind: "categories", ids: ["solo"] }, 3),
  ];
  const result = platinumProgress(places, index, found, { x: 2 }, requirements);
  expect(result.rows[0]).toMatchObject({ autoDone: 0, manual: 1, done: 1, target: 1, complete: true });
  expect(result.rows[1]).toMatchObject({ autoDone: 1, manual: 2, done: 2, target: 3, complete: false });
  expect(result.completed).toBe(1);
  expect(result.total).toBe(2);

  const over = platinumProgress(places, index, found, { x: 99 }, [req(undefined, 3)]);
  expect(over.rows[0]).toMatchObject({ manual: 3, done: 3, complete: true });
});

it("ignores unknown found keys and throws on unknown auto ids", () => {
  expect(() =>
    evaluateAuto(req({ kind: "categories", ids: ["missing"] }), places, index, found),
  ).toThrow(/unknown category/);
  expect(() =>
    evaluateAuto(req({ kind: "group", groupId: "missing" }), places, index, found),
  ).toThrow(/unknown group/);
  const result = platinumProgress(places, index, { ghost: true } as Record<string, true>, { x: Number.NaN }, [req()]);
  expect(result.rows).toHaveLength(1);
  expect(result.rows[0].manual).toBe(0);
});
