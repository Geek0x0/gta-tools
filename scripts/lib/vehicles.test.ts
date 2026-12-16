import { describe, expect, it } from "vitest";
import { buildTextDict, joaat } from "./text.ts";
import { buildVehicles, buildWeapons, ratings } from "./vehicles.ts";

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

describe("buildVehicles", () => {
  const out = buildVehicles(
    [
      { id: "a", name: "Fast", description: "d", group: "Cars", class: "Sports", labels: { name: "V_NAME", description: "V_DESC" }, ratings: { Speed: 9, Strength: 5 } },
      { id: "b", name: "Slow", description: "d2", group: "Cars", class: "Donks" },
      { id: "c", name: "Odd", description: "d3", group: "Bikes", class: "Unknown Class" },
      { id: "d", name: "Twin", description: "d4", group: "Cars", class: "Sports" },
    ],
    { classZh: { Donks: "高脚车", Sports: "运动" }, ratingKeys: keys },
    dict,
  );

  it("falls back from dictionary to the taxonomy to the English class", () => {
    expect(out.classes).toEqual({ Sports: "跑车", Donks: "高脚车", "Unknown Class": "Unknown Class" });
  });

  it("builds vehicles with label text and ratings", () => {
    expect(out.vehicles[0]).toEqual({ id: "a", en: "Fast", zh: "极速", desc: "很快。", g: "Cars", c: "Sports", r: [9, 5] });
    expect(out.vehicles[1]).toMatchObject({ zh: "Slow", desc: "d2", r: null });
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
