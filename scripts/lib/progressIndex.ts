import type { CatalogData, PlacesData, ProgressIndexData } from "../../src/data/types.ts";

export function buildProgressIndex(places: PlacesData, catalog: CatalogData): ProgressIndexData {
  const track = new Map<string, boolean>();
  for (const g of places.groups) for (const c of g.categories) track.set(c.id, c.track);

  const trackable: Record<string, string[]> = {};
  for (const p of places.points) {
    if (!(p.tr ?? track.get(p.c))) continue;
    (trackable[p.c] ??= []).push(p.k);
  }

  return {
    snapshot: places.snapshot,
    trackable,
    ownable: [
      ...catalog.clothing.flatMap((c) => c.v.map((v) => v.id)),
      ...catalog.barber.map((b) => b.id),
      ...catalog.tattoos.flatMap((t) => t.v.map((v) => v.id)),
    ],
  };
}
