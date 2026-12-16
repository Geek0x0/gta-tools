import { describe, expect, it } from "vitest";
import type { CatalogData } from "../../src/data/types.ts";
import { barberSwatchOf, mergeSwatches, swatchOf } from "./swatch.ts";

describe("swatchOf", () => {
  it("upper-cases valid hex and rejects anything else", () => {
    expect(swatchOf("#aabbcc")).toBe("#AABBCC");
    expect(swatchOf("#AABBCC")).toBe("#AABBCC");
    for (const bad of ["aabbcc", "#abc", "#gggggg", "#aabbccdd", 5, null, undefined]) expect(swatchOf(bad)).toBeUndefined();
  });
});

describe("mergeSwatches", () => {
  it("adds sw to clothing variants and barber items only when valid", () => {
    const catalog = {
      build: "x",
      tattoos: [],
      clothing: [
        {
          id: "g",
          en: "",
          zh: "",
          sec: "tops",
          sub: "other",
          v: [
            { id: "0x1", en: "", zh: "", p: null, ch: null },
            { id: "0x2", en: "", zh: "", p: null, ch: null },
            { id: "0x3", en: "", zh: "", p: null, ch: null },
          ],
        },
      ],
      barber: [{ id: "0x4", en: "", zh: "", cat: "hair-color", sub: "other", p: null, ch: null }],
    } satisfies CatalogData;
    mergeSwatches(
      catalog,
      [
        { id: "0x1", swatch: "#ff0000" },
        { id: "0x2", swatch: "red" },
      ],
      [{ id: "0x4", hex: "#00ff00" }],
    );
    expect(catalog.clothing[0].v.map((v) => (v as { sw?: string }).sw)).toEqual(["#FF0000", undefined, undefined]);
    expect("sw" in catalog.clothing[0].v[1]).toBe(false);
    expect((catalog.barber[0] as { sw?: string[] }).sw).toEqual(["#00FF00"]);
  });
});

describe("barberSwatchOf", () => {
  it("returns the base colour then the masks, upper-cased and de-duplicated", () => {
    expect(barberSwatchOf({ id: "a", hex: "#aa0000", maskHexes: ["#00bb00", "#AA0000", "#00bb00", "nope", 3] })).toEqual([
      "#AA0000",
      "#00BB00",
    ]);
  });

  it("works without masks and is absent without a valid base", () => {
    expect(barberSwatchOf({ id: "a", hex: "#112233" })).toEqual(["#112233"]);
    expect(barberSwatchOf({ id: "a", maskHexes: ["#112233"] })).toBeUndefined();
    expect(barberSwatchOf({ id: "a", hex: "bad" })).toBeUndefined();
    expect(barberSwatchOf(undefined)).toBeUndefined();
  });
});
