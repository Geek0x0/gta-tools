import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CatalogData } from "../../src/data/types.ts";

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const catalog = readJson<CatalogData>("public/data/catalog.json");
const spec = readJson<Record<string, Record<string, string>>>("scripts/spec/watch-images.json");
const watches = catalog.clothing.filter((c) => c.sub === "watches");

describe("watch-images.json", () => {
  it("maps every watch variant to an https webp URL", () => {
    for (const item of watches) {
      for (const v of item.v) {
        expect(spec[item.en]?.[v.en], `${item.en} / ${v.en}`).toMatch(/^https:\/\/.+\.webp$/);
      }
    }
  });
});
