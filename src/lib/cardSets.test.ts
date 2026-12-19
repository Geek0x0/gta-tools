import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PlaceCategory, PlacePoint, PlacesData } from "../data/types.ts";
import { buildPlaceIndex } from "./places.ts";
import { CARD_SETS_GROUP_ID, cardSetProgress } from "./cardSets.ts";

const category = (id: string, zh: string, track = true): PlaceCategory => ({
  id,
  en: id,
  zh,
  count: 0,
  track,
});

const point = (c: string, i: number): PlacePoint =>
  ({ k: `${c}-${i}`, c, n: `${c} ${i}`, x: 0, y: 0 } as PlacePoint);

const places: PlacesData = {
  snapshot: "test",
  groups: [
    {
      id: "other",
      en: "Other",
      zh: "其他",
      color: "#000000",
      defaultOn: false,
      categories: [category("other-cat", "其他分类")],
    },
    {
      id: CARD_SETS_GROUP_ID,
      en: "Collectible Cards",
      zh: "收藏卡",
      color: "#ffffff",
      defaultOn: false,
      categories: [
        category("a", "A 套"),
        category("b", "B 套"),
        category("c", "C 套"),
        category("off", "未追踪套", false),
      ],
    },
  ],
  points: [
    point("other-cat", 0),
    point("a", 0),
    point("a", 1),
    point("b", 0),
    point("c", 0),
    point("c", 1),
    point("off", 0),
    point("off", 1),
  ],
};

describe("cardSetProgress", () => {
  it("counts sets in group order and ignores untracked sets and duplicate keys", () => {
    const index = buildPlaceIndex(places);
    const result = cardSetProgress(places, index, [
      "a-0",
      "a-1",
      "a-1",
      "b-0",
      "other-cat-0",
      "ghost",
    ]);

    expect(result.completed).toBe(2);
    expect(result.total).toBe(4);
    expect(result.sets).toEqual([
      { id: "a", zh: "A 套", found: 2, total: 2, complete: true },
      { id: "b", zh: "B 套", found: 1, total: 1, complete: true },
      { id: "c", zh: "C 套", found: 0, total: 2, complete: false },
      { id: "off", zh: "未追踪套", found: 0, total: 0, complete: false },
    ]);
  });

  it("returns an empty result when the card-set group is missing", () => {
    const withoutCards: PlacesData = {
      ...places,
      groups: places.groups.filter((g) => g.id !== CARD_SETS_GROUP_ID),
    };
    const index = buildPlaceIndex(withoutCards);

    expect(cardSetProgress(withoutCards, index, ["a-0"])).toEqual({
      sets: [],
      completed: 0,
      total: 0,
    });
  });

  it("returns an empty result when the card-set group is empty", () => {
    const emptyCards: PlacesData = {
      ...places,
      groups: places.groups.map((g) =>
        g.id === CARD_SETS_GROUP_ID ? { ...g, categories: [] } : g,
      ),
    };
    const index = buildPlaceIndex(emptyCards);

    expect(cardSetProgress(emptyCards, index, ["a-0"])).toEqual({
      sets: [],
      completed: 0,
      total: 0,
    });
  });

  it("aggregates all 18 real card sets with 482 cards", () => {
    const realPlaces = JSON.parse(
      readFileSync(new URL("../../public/data/places.json", import.meta.url), "utf8"),
    ) as PlacesData;
    const index = buildPlaceIndex(realPlaces);
    const none = cardSetProgress(realPlaces, index, []);

    expect(none.total).toBe(18);
    expect(none.completed).toBe(0);
    expect(none.sets.reduce((sum, set) => sum + set.total, 0)).toBe(482);
    expect(none.sets.every((set) => set.total > 0)).toBe(true);

    const allFound = [...index.trackableByCat.values()].flat().map((p) => p.k);
    expect(cardSetProgress(realPlaces, index, allFound)).toMatchObject({
      completed: 18,
      total: 18,
    });
  });
});
