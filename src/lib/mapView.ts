import type { PlacePoint, PlacesData } from "../data/types";

type Meta = { zh: string; track: boolean; color: string };

export function visiblePoints(args: {
  collection: { points: PlacePoint[] } | null;
  routeCat: string | null;
  enabled: ReadonlySet<string>;
  pointsByCat: ReadonlyMap<string, PlacePoint[]>;
  catMeta: ReadonlyMap<string, Meta>;
  foundSet: ReadonlySet<string>;
  hideFound: boolean;
}): { p: PlacePoint; color: string; trackable: boolean; found: boolean }[] {
  const { collection, routeCat, enabled, pointsByCat, catMeta, foundSet, hideFound } = args;
  const out: { p: PlacePoint; color: string; trackable: boolean; found: boolean }[] = [];
  if (collection) {
    for (const p of collection.points) {
      const meta = catMeta.get(p.c);
      out.push({ p, color: meta?.color ?? "#888", trackable: !!(p.tr ?? meta?.track), found: foundSet.has(p.k) });
    }
    return out;
  }
  for (const cat of routeCat ? [routeCat] : enabled) {
    const meta = catMeta.get(cat);
    const color = meta?.color ?? "#888";
    for (const p of pointsByCat.get(cat) ?? []) {
      const found = foundSet.has(p.k);
      if (found && hideFound && !routeCat) continue;
      out.push({ p, color, trackable: !!(p.tr ?? meta?.track), found });
    }
  }
  return out;
}

export function shouldCluster(args: { routeCat: string | null; hasCollection: boolean; zoom: number; count: number }): boolean {
  return !args.routeCat && !args.hasCollection && args.zoom <= 2 && args.count > 300;
}

export function quickLayerIds(places: PlacesData, catMeta: ReadonlyMap<string, unknown>, layer: { group?: string; cats?: string[] }): string[] {
  const ids = layer.group ? (places.groups.find((g) => g.id === layer.group)?.categories.map((c) => c.id) ?? []) : (layer.cats ?? []);
  return ids.filter((id) => catMeta.has(id));
}
