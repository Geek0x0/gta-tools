import type { PlacesData } from "../data/types";
import type { PlaceIndex } from "./places";

export function treasureProgress(
  places: PlacesData,
  index: PlaceIndex,
  found: readonly string[],
): { categories: string[]; done: number; total: number } {
  const categories = [...new Set(places.treasureCategories ?? [])].sort();
  const foundSet = new Set(found);
  let done = 0;
  let total = 0;
  for (const id of categories) {
    const points = index.trackableByCat.get(id) ?? [];
    total += points.length;
    for (const p of points) if (foundSet.has(p.k)) done += 1;
  }
  return { categories, done, total };
}
