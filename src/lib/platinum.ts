import type { PlatinumAuto, PlatinumRequirement } from "../data/platinum";
import { PLATINUM_REQUIREMENTS } from "../data/platinum";
import type { PlacesData } from "../data/types";
import type { PlaceIndex } from "./places";

export interface PlatinumRowState {
  id: string;
  autoDone: number;
  manual: number;
  done: number;
  target: number;
  complete: boolean;
}

function foundCountsByCategory(index: PlaceIndex, found: Record<string, true>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const key of Object.keys(found)) {
    if (!found[key]) continue;
    const point = index.pointByKey.get(key);
    if (!point) continue;
    if (!(point.tr ?? index.catMeta.get(point.c)?.track)) continue;
    counts.set(point.c, (counts.get(point.c) ?? 0) + 1);
  }
  return counts;
}

function resolveGroup(places: PlacesData, groupId: string) {
  const group = places.groups.find((g) => g.id === groupId);
  if (!group) throw new Error(`platinum: unknown group ${groupId}`);
  return group;
}

function evaluateCategories(
  auto: Extract<PlatinumAuto, { kind: "categories" }>,
  index: PlaceIndex,
  counts: Map<string, number>,
): number {
  let total = 0;
  for (const id of auto.ids) {
    if (!index.catMeta.has(id)) throw new Error(`platinum: unknown category ${id}`);
    const count = counts.get(id) ?? 0;
    total += auto.perCategoryTarget === undefined ? count : Math.min(count, auto.perCategoryTarget);
  }
  return total;
}

function evaluateGroup(auto: Extract<PlatinumAuto, { kind: "group" }>, places: PlacesData, counts: Map<string, number>): number {
  const group = resolveGroup(places, auto.groupId);
  let total = 0;
  for (const category of group.categories) total += counts.get(category.id) ?? 0;
  return total;
}

function evaluateCardSets(auto: Extract<PlatinumAuto, { kind: "cardSets" }>, places: PlacesData, index: PlaceIndex, found: Record<string, true>): number {
  const group = resolveGroup(places, auto.groupId);
  let sets = 0;
  for (const category of group.categories) {
    const points = index.pointsByCat.get(category.id) ?? [];
    if (
      points.length > 0 &&
      points.every((p) => (p.tr ?? index.catMeta.get(p.c)?.track) && found[p.k])
    ) {
      sets++;
    }
  }
  return sets;
}

export function evaluateAuto(
  req: PlatinumRequirement,
  places: PlacesData,
  index: PlaceIndex,
  found: Record<string, true>,
): number {
  const auto = req.auto;
  if (!auto) return 0;
  switch (auto.kind) {
    case "categories":
      return evaluateCategories(auto, index, foundCountsByCategory(index, found));
    case "group":
      return evaluateGroup(auto, places, foundCountsByCategory(index, found));
    case "cardSets":
      return evaluateCardSets(auto, places, index, found);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function manualCount(value: number | undefined, target: number): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  return clamp(Math.floor(value), 0, target);
}

export function platinumProgress(
  places: PlacesData,
  index: PlaceIndex,
  found: Record<string, true>,
  manual: Record<string, number>,
  requirements: readonly PlatinumRequirement[] = PLATINUM_REQUIREMENTS,
): { rows: PlatinumRowState[]; completed: number; total: number } {
  const rows = requirements.map((req): PlatinumRowState => {
    const autoDone = evaluateAuto(req, places, index, found);
    const manualDone = manualCount(manual[req.id], req.target);
    const done = Math.max(autoDone, manualDone);
    return {
      id: req.id,
      autoDone,
      manual: manualDone,
      done,
      target: req.target,
      complete: done >= req.target,
    };
  });
  return {
    rows,
    completed: rows.filter((r) => r.complete).length,
    total: rows.length,
  };
}
