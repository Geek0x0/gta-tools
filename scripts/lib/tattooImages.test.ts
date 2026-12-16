import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CatalogData } from "../../src/data/types.ts";
import { TATTOO_IMAGE_MISSING } from "../../src/lib/catalogImages.ts";

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const catalog = readJson<CatalogData>("public/data/catalog.json");
const spec = readJson<Record<string, string>>("scripts/spec/tattoo-images.json");
const variantIds = new Set(catalog.tattoos.flatMap((t) => t.v.map((v) => v.id)));

describe("tattoo-images.json", () => {
  it("maps every available tattoo variant to an https webp URL", () => {
    for (const t of catalog.tattoos) {
      for (const v of t.v) {
        if (TATTOO_IMAGE_MISSING.has(v.id)) {
          expect(spec[v.id], `${t.en} should stay unmapped`).toBeUndefined();
          continue;
        }
        expect(spec[v.id], `${t.en} (${v.type ?? "default"})`).toMatch(/^https:\/\/.+\.webp$/);
      }
    }
  });

  it("has no unknown tattoo variants", () => {
    for (const [id, url] of Object.entries(spec)) {
      expect(variantIds.has(id), id).toBe(true);
      expect(url, id).toMatch(/^https:\/\/.+\.webp$/);
    }
    expect(Object.keys(spec)).toHaveLength(variantIds.size - TATTOO_IMAGE_MISSING.size);
  });
});
