import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CatalogData } from "../../src/data/types.ts";

type ClothingImageSource = string | Record<string, string>;
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const catalog = readJson<CatalogData>("public/data/catalog.json");
const spec = readJson<Record<string, Record<string, ClothingImageSource>>>(
  "scripts/spec/clothing-images.json",
);
const pairs = new Set(
  catalog.clothing
    .filter((c) => c.sub !== "watches")
    .flatMap((item) => item.v.map((v) => `${item.en}\0${v.en}`)),
);
const watchNames = new Set(catalog.clothing.filter((c) => c.sub === "watches").map((c) => c.en));

describe("clothing-images.json", () => {
  it("maps catalog clothing variants to https webp URLs", () => {
    let count = 0;
    for (const [item, variants] of Object.entries(spec)) {
      expect(watchNames.has(item), `${item} is a watch`).toBe(false);
      for (const [variant, source] of Object.entries(variants)) {
        const urls = typeof source === "string" ? [source] : Object.values(source);
        expect(urls.length, `${item} / ${variant}`).toBeGreaterThan(0);
        for (const url of urls) {
          expect(url, `${item} / ${variant}`).toMatch(/^https:\/\/.+\.webp$/);
        }
        expect(pairs.has(`${item}\0${variant}`), `${item} / ${variant}`).toBe(true);
        count++;
      }
    }
    expect(count).toBeGreaterThan(0);
  });
});
