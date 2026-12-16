import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CatalogData } from "../../src/data/types.ts";
import { BARBER_IMAGE_CATS } from "../../src/lib/catalogImages.ts";

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const catalog = readJson<CatalogData>("public/data/catalog.json");
const spec = readJson<Record<string, string>>("scripts/spec/barber-images.json");
const targetIds = new Set(catalog.barber.filter((b) => BARBER_IMAGE_CATS.has(b.cat)).map((b) => b.id));

describe("barber-images.json", () => {
  it("maps every hairstyle, facial hair, piercing and grillz item to an https webp URL", () => {
    for (const b of catalog.barber.filter((b) => BARBER_IMAGE_CATS.has(b.cat))) {
      expect(spec[b.id], `${b.en} (${b.cat})`).toMatch(/^https:\/\/.+\.webp$/);
    }
  });

  it("only maps items from those categories", () => {
    for (const [id, url] of Object.entries(spec)) {
      expect(targetIds.has(id), id).toBe(true);
      expect(url, id).toMatch(/^https:\/\/.+\.webp$/);
    }
    expect(Object.keys(spec)).toHaveLength(targetIds.size);
  });
});
