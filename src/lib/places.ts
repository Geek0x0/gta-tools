import { norm } from "./norm";
import { useMemo } from "react";
import type { PlacePoint, PlacesData } from "../data/types";

export interface CategoryMeta {
  zh: string;
  en: string;
  color: string;
  track: boolean;
  groupId: string;
}

export interface PlaceIndex {
  pointByKey: Map<string, PlacePoint>;
  pointsByCat: Map<string, PlacePoint[]>;
  catMeta: Map<string, CategoryMeta>;
  trackableByCat: Map<string, PlacePoint[]>;
}

const indexes = new WeakMap<PlacesData, PlaceIndex>();

export function buildPlaceIndex(places: PlacesData): PlaceIndex {
  const pointByKey = new Map<string, PlacePoint>();
  const pointsByCat = new Map<string, PlacePoint[]>();
  const catMeta: PlaceIndex["catMeta"] = new Map();
  for (const g of places.groups) {
    for (const c of g.categories) {
      catMeta.set(c.id, { zh: c.zh, en: c.en, color: g.color, track: c.track, groupId: g.id });
    }
  }
  const trackableByCat = new Map<string, PlacePoint[]>();
  for (const p of places.points) {
    pointByKey.set(p.k, p);
    const list = pointsByCat.get(p.c);
    if (list) list.push(p);
    else pointsByCat.set(p.c, [p]);
    if (p.tr ?? catMeta.get(p.c)?.track) {
      const t = trackableByCat.get(p.c);
      if (t) t.push(p);
      else trackableByCat.set(p.c, [p]);
    }
  }
  return { pointByKey, pointsByCat, catMeta, trackableByCat };
}

export function usePlaceIndex(places: PlacesData): PlaceIndex {
  return useMemo(() => {
    let index = indexes.get(places);
    if (!index) {
      index = buildPlaceIndex(places);
      indexes.set(places, index);
    }
    return index;
  }, [places]);
}

export function foundByCategory(found: string[], index: PlaceIndex): Map<string, number> {
  const counts = new Map<string, number>();
  for (const k of found) {
    const p = index.pointByKey.get(k);
    if (p && (p.tr ?? index.catMeta.get(p.c)?.track)) counts.set(p.c, (counts.get(p.c) ?? 0) + 1);
  }
  return counts;
}

export function defaultCats(places: PlacesData): string[] {
  return places.groups.filter((g) => g.defaultOn).flatMap((g) => g.categories.map((c) => c.id));
}

export function showEn(zh: string, en: string | undefined, generic?: string): string | null {
  if (!en || norm(en) === norm(zh) || (generic !== undefined && zh === generic)) return null;
  return en;
}
