import type { PlacePoint, PlacesData } from "../data/types";
import type { PlaceIndex } from "./places";

export function searchPlaces(points: PlacePoint[], index: PlaceIndex, query: string, limit = 30): PlacePoint[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: PlacePoint[] = [];
  for (const p of points) {
    const meta = index.catMeta.get(p.c);
    const hay = `${p.n}\n${p.e ?? ""}\n${meta?.zh ?? ""}\n${meta?.en ?? ""}`.toLowerCase();
    if (hay.includes(q)) {
      out.push(p);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export function mapSearchCandidates(
  places: PlacesData,
  index: PlaceIndex,
  routeCat: string | null,
  collectionPoints: PlacePoint[] | null,
  hideFound: boolean,
  found: Set<string>,
): PlacePoint[] {
  if (collectionPoints) return collectionPoints;
  if (routeCat) {
    const list = index.pointsByCat.get(routeCat) ?? [];
    return hideFound ? list.filter((p) => !found.has(p.k)) : list;
  }
  return places.points;
}
