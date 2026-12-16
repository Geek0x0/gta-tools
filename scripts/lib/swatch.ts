import type { CatalogData } from "../../src/data/types.ts";

export interface SwatchItem {
  id: string;
  swatch?: unknown;
}

export function swatchOf(value: unknown): string | undefined {
  return typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value) ? value.toUpperCase() : undefined;
}

export interface BarberSwatch {
  id: string;
  hex?: unknown;
  maskHexes?: unknown;
}

export function barberSwatchOf(entry: BarberSwatch | undefined): string[] | undefined {
  const base = swatchOf(entry?.hex);
  if (!base) return undefined;
  const masks = Array.isArray(entry?.maskHexes) ? entry.maskHexes.map(swatchOf) : [];
  return [...new Set([base, ...masks.filter((m): m is string => !!m)])];
}

export function mergeSwatches(catalog: CatalogData, items: SwatchItem[], barberSwatches: BarberSwatch[]): void {
  const byId = new Map(items.map((i) => [i.id, swatchOf(i.swatch)]));
  for (const c of catalog.clothing) {
    for (const v of c.v) {
      const sw = byId.get(v.id);
      if (sw) v.sw = sw;
    }
  }
  const barberById = new Map(barberSwatches.map((s) => [s.id, s]));
  for (const b of catalog.barber) {
    const sw = barberSwatchOf(barberById.get(b.id));
    if (sw) b.sw = sw;
  }
}
