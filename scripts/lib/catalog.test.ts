import { describe, expect, it } from "vitest";
import { buildBarber, buildClothing, buildTattoos, colorsOf } from "./catalog.ts";
import type { CatalogTaxonomy, RawClothingGroup, RawItem } from "./catalog.ts";

const tax: CatalogTaxonomy = {
  characterTags: { J_TAG: "J", L_TAG: "L" },
  colors: [
    { id: "black", words: ["black", "onyx"] },
    { id: "blue", words: ["blue", "navy"] },
    { id: "pink", words: ["pink", "ombr\u00e9"] },
    { id: "pattern", words: ["camo"] },
  ],
  clothing: {
    sections: [
      { id: "tops", prefixes: ["Wardrobe > Tops"] },
      { id: "accessories", prefixes: ["Wardrobe > Accessories"] },
      { id: "other", prefixes: [] },
    ],
    subs: {
      tops: [{ id: "jackets", match: "Jackets" }],
      accessories: [
        { id: "watches", match: "0xDBE270F9" },
        { id: "headwear", match: "Headwear" },
      ],
      other: [],
    },
  },
  barber: {
    categories: [
      { id: "hairstyle", prefix: "Hair & Makeup > Hairstyle" },
      { id: "other", prefix: null },
    ],
    rootCharacters: { Barber: "J", "Hair & Makeup": "L" },
    creativeSegment: "Creative Styles",
    subs: [
      { id: "standard", match: "Standard" },
      { id: "creative", match: null },
      { id: "other", match: null },
    ],
  },
  tattoos: {
    parts: [
      { id: "left-leg", match: "Left Leg" },
      { id: "other", match: null },
    ],
  },
};

function row(item: string, over: Partial<RawItem> = {}): RawItem {
  return {
    item,
    name: item,
    names: null,
    category_name: null,
    menu_paths: null,
    price: null,
    tags: null,
    type_label: null,
    ...over,
  };
}

function group(id: string, category_name: string | null, items: string[], over: Partial<RawClothingGroup> = {}) {
  return {
    id,
    name: id,
    names: null,
    category_name,
    variants: items.map((item) => ({ item, variant: `v-${item}`, price: 10 })),
    ...over,
  } satisfies RawClothingGroup;
}

describe("buildClothing", () => {
  it("picks section by prefix and sub from the third path segment", () => {
    const rows = [
      row("a", { menu_paths: ["Clothing > Jackets", "Wardrobe > Tops > Jackets > Bomber"] }),
      row("w", { menu_paths: ["Wardrobe > Accessories > 0xDBE270F9"] }),
    ];
    const out = buildClothing(
      [group("g1", "Wardrobe > Tops > Jackets > Denim", ["a"]), group("g2", "Wardrobe > Accessories > X", ["w"])],
      rows,
      tax,
    );
    expect(out.map((i) => [i.sec, i.sub])).toEqual([
      ["tops", "jackets"],
      ["accessories", "watches"],
    ]);
  });

  it("falls back to watch names for accessories", () => {
    const rows = [row("w", { name: "Classic Watch (Gold)", menu_paths: ["Wardrobe > Accessories > Other"] })];
    const out = buildClothing([group("g", "Wardrobe > Accessories", ["w"])], rows, tax);
    expect(out[0].sub).toBe("watches");
  });

  it("uses other for unknown section and sub", () => {
    const out = buildClothing([group("g", null, ["x"]), group("h", "Wardrobe > Tops", ["y"])], [row("x"), row("y")], tax);
    expect(out.map((i) => [i.sec, i.sub])).toEqual([
      ["other", "other"],
      ["tops", "other"],
    ]);
  });

  it("infers character with J first and extracts zh variant names", () => {
    const rows = [
      row("a", { tags: ["L_TAG", "J_TAG"], names: { "zh-Hans": "夹克 (大地绿)" } }),
      row("b", { tags: ["L_TAG"], names: { "zh-Hans": "夹克（黑色）" } }),
      row("c", { names: { "zh-Hans": "夹克" } }),
    ];
    const out = buildClothing([group("g", "Wardrobe > Tops", ["a", "b", "c"], { names: { "zh-Hans": "夹克" } })], rows, tax);
    expect(out[0].zh).toBe("夹克");
    expect(out[0].v.map((v) => [v.zh, v.ch])).toEqual([
      ["大地绿", "J"],
      ["黑色", "L"],
      ["v-c", null],
    ]);
  });

  it("drops groups whose rows are all unnamed", () => {
    const out = buildClothing([group("g", "Wardrobe > Tops", ["a"])], [row("a", { name: null })], tax);
    expect(out).toEqual([]);
  });
});

describe("buildBarber", () => {
  const hair = "Hair & Makeup > Hairstyle > Short";

  it("assigns category by prefix and drops unnamed rows", () => {
    const out = buildBarber(
      [row("a", { category_name: hair, price: 5 }), row("b", { category_name: "Nowhere" }), row("c", { name: null })],
      tax,
    );
    expect(out.map((i) => [i.id, i.cat, i.p])).toEqual([
      ["a", "hairstyle", 5],
      ["b", "other", null],
    ]);
  });

  it("takes the character from the menu root, null when both roots, else from tags", () => {
    const out = buildBarber(
      [
        row("l", { menu_paths: ["Hair & Makeup > Hairstyle > Standard"], tags: ["J_TAG"] }),
        row("j", { menu_paths: ["Barber > Hair Color > Standard"] }),
        row("both", { menu_paths: ["Barber > X > Standard", "Hair & Makeup > X > Standard"] }),
        row("tag", { menu_paths: ["Unknown > X"], tags: ["L_TAG"] }),
        row("none"),
      ],
      tax,
    );
    expect(out.map((i) => i.ch)).toEqual(["L", "J", null, "L", null]);
  });

  it("derives the sub from the first menu path", () => {
    const out = buildBarber(
      [
        row("s", { menu_paths: ["Hair & Makeup > Hairstyle > Standard > A"] }),
        row("c", { menu_paths: ["Hair & Makeup > Creative Styles"] }),
        row("u", { menu_paths: ["Hair & Makeup > Hairstyle > Weird"] }),
        row("n", { menu_paths: ["Hair & Makeup"] }),
        row("e"),
      ],
      tax,
    );
    expect(out.map((i) => i.sub)).toEqual(["standard", "creative", "other", "other", "other"]);
  });
});

describe("buildTattoos", () => {
  it("takes the part after the Tattoos segment and groups by name and part", () => {
    const path = "0x619B75BF > Tattoos > Left Leg > Signature";
    const out = buildTattoos(
      [
        row("o", { name: "Koi", type_label: "Outline", price: 1, menu_paths: [path] }),
        row("s", { name: "Koi", type_label: "Shaded", price: 2, menu_paths: [path] }),
        row("c", { name: "Koi", type_label: "Colored", price: 3, menu_paths: [path] }),
        row("n", { name: "Koi", price: 4 }),
      ],
      tax,
    );
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ id: "o", part: "left-leg" });
    expect(out[0].v).toEqual([
      { id: "o", type: "Outline", p: 1 },
      { id: "s", type: "Shaded", p: 2 },
      { id: "c", type: "Colored", p: 3 },
    ]);
    expect(out[1]).toMatchObject({ id: "n", part: "other" });
  });
});

describe("colorsOf", () => {
  const colors = tax.colors;

  it("finds every colour word and orders by taxonomy", () => {
    expect(colorsOf("Navy Blue / Black", colors)).toEqual(["black", "blue"]);
    expect(colorsOf("Onyx", colors)).toEqual(["black"]);
  });

  it("matches accented words", () => {
    expect(colorsOf("Pink Ombr\u00e9", colors)).toEqual(["pink"]);
    expect(colorsOf("Ombr\u00e9", colors)).toEqual(["pink"]);
  });

  it("is empty without a match", () => {
    expect(colorsOf("Midnight Special", colors)).toEqual([]);
    expect(colorsOf("", colors)).toEqual([]);
  });

  it("is stored on variants", () => {
    const out = buildClothing(
      [{ id: "g", name: "G", names: null, category_name: "Wardrobe > Tops", variants: [{ item: "a", variant: "Navy Camo", price: 1 }, { item: "b", variant: "Plain", price: 1 }] }],
      [row("a"), row("b")],
      tax,
    );
    expect(out[0].v[0].col).toEqual(["blue", "pattern"]);
    expect("col" in out[0].v[1]).toBe(false);
  });
});
