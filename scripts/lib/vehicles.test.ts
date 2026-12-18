import { describe, expect, it } from "vitest";
import { buildTextDict, joaat } from "./text.ts";
import { buildWeapons, ratings } from "./vehicles.ts";

const dict = buildTextDict(
  [
    ["h1", "Sports"],
      ],
  [
    ["h1", "跑车"],
    [joaat("V_NAME"), "极速"],
    [joaat("V_DESC"), "很快。"],
    [joaat("E_NAME"), "望远镜"],
  ],
);

const keys = ["Speed", "Strength"];

describe("ratings", () => {
  it("rounds to one decimal in key order and is null without ratings", () => {
    expect(ratings({ ratings: { Strength: 7.25, Speed: 8.04 } }, keys)).toEqual([8, 7.3]);
    expect(ratings({ ratings: null }, keys)).toBeNull();
    expect(ratings({}, keys)).toBeNull();
  });

  it("throws on a missing key", () => {
    expect(() => ratings({ ratings: { Speed: 1 } }, keys)).toThrow(/Strength/);
  });
});

describe("buildWeapons", () => {
  it("builds weapons and equipment", () => {
    const out = buildWeapons(
      [{ id: "w", name: "Pistol", description: "d", filter: "Guns", ratings: { Speed: 1.26, Strength: 2 } }],
      [{ id: "e", name: "Binoculars", description: "ed", labels: { name: "E_NAME" } }],
      { ratingKeys: keys },
      dict,
    );
    expect(out.weapons).toEqual([{ id: "w", en: "Pistol", zh: "Pistol", desc: "d", g: "Guns", r: [1.3, 2] }]);
    expect(out.equipment).toEqual([{ id: "e", en: "Binoculars", zh: "望远镜", desc: "ed" }]);
  });
});
