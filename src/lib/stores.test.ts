import { describe, expect, it } from "vitest";
import type { Store } from "../data/types";
import { brandMatchesType, groupBrands } from "./stores";

const store = (id: string, brand: string, type: string, cats: string[]): Store => ({
  id,
  en: id,
  zh: id,
  brand,
  type,
  x: 0,
  y: 0,
  place: null,
  cats,
});

describe("groupBrands", () => {
  const brands = groupBrands([
    store("a", "未命名服装店", "Clothing", ["上衣"]),
    store("b", "Nola", "Clothing", ["上衣", "鞋子"]),
    store("c", "Nola", "Shoe", ["鞋子", "帽子"]),
  ]);

  it("keeps first-seen order with the unnamed group last", () => {
    expect(brands.map((b) => b.name)).toEqual(["Nola", "未命名服装店"]);
  });

  it("deduplicates shelf categories in first-seen order", () => {
    expect(brands[0].cats).toEqual(["上衣", "鞋子", "帽子"]);
    expect(brands[0].stores).toHaveLength(2);
  });

  it("matches a type when any store has it", () => {
    expect(brandMatchesType(brands[0], "Shoe")).toBe(true);
    expect(brandMatchesType(brands[1], "Shoe")).toBe(false);
    expect(brandMatchesType(brands[1], "all")).toBe(true);
  });
});
