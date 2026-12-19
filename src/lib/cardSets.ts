import type { PlacesData } from "../data/types";
import type { PlaceIndex } from "./places";

export const CARD_SETS_GROUP_ID = "collectible_cards";

export interface CardSetProgress {
  id: string;
  zh: string;
  found: number;
  total: number;
  complete: boolean;
}

export function cardSetProgress(
  places: PlacesData,
  index: PlaceIndex,
  found: readonly string[],
): { sets: CardSetProgress[]; completed: number; total: number } {
  const group = places.groups.find((g) => g.id === CARD_SETS_GROUP_ID);
  if (!group) return { sets: [], completed: 0, total: 0 };

  const foundSet = new Set(found);
  const sets = group.categories.map((category) => {
    const points = index.trackableByCat.get(category.id) ?? [];
    const total = points.length;
    const count = points.filter((p) => foundSet.has(p.k)).length;
    return {
      id: category.id,
      zh: category.zh,
      found: count,
      total,
      complete: total > 0 && count === total,
    };
  });

  return {
    sets,
    completed: sets.filter((set) => set.complete).length,
    total: sets.length,
  };
}
