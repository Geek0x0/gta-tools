import type { PlacePoint } from "../data/types";
import type { PlaceIndex } from "./places";

export interface MapCollection {
  kind: "points" | "category";
  points: PlacePoint[];
  categoryId: string | null;
}

export interface MapCollectionParams {
  route?: string | null;
  place?: string | null;
  points?: string | null;
  cat?: string | null;
}

export function parsePointKeys(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const part of raw.split(",")) {
    const key = part.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
  }
  return keys;
}

export function resolveMapCollection(params: MapCollectionParams, index: PlaceIndex): MapCollection | null {
  if (params.route && index.catMeta.has(params.route)) return null;
  if (params.place && index.pointByKey.has(params.place)) return null;
  if (params.points) {
    const points = parsePointKeys(params.points)
      .map((k) => index.pointByKey.get(k))
      .filter((p): p is PlacePoint => p !== undefined);
    if (points.length > 0) return { kind: "points", points, categoryId: null };
    return null;
  }
  if (params.cat && index.catMeta.has(params.cat)) {
    const points = index.pointsByCat.get(params.cat);
    if (points && points.length > 0) return { kind: "category", points, categoryId: params.cat };
  }
  return null;
}
