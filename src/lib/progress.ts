import type { ProgressIndexData } from "../data/types";

export interface ProgressSummary {
  found: number;
  foundTotal: number;
  owned: number;
  ownedTotal: number;
  unknownFound: number;
  unknownOwned: number;
}

const validSetsCache = new WeakMap<
  ProgressIndexData,
  { found: ReadonlySet<string>; owned: ReadonlySet<string> }
>();

function cachedValidSets(index: ProgressIndexData): {
  found: ReadonlySet<string>;
  owned: ReadonlySet<string>;
} {
  let sets = validSetsCache.get(index);
  if (!sets) {
    sets = {
      found: new Set(Object.values(index.trackable).flat()),
      owned: new Set(index.ownable),
    };
    validSetsCache.set(index, sets);
  }
  return sets;
}

export function validProgressSets(index: ProgressIndexData): { found: Set<string>; owned: Set<string> } {
  const sets = cachedValidSets(index);
  return { found: new Set(sets.found), owned: new Set(sets.owned) };
}

function prune(list: string[], valid: ReadonlySet<string>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of list) {
    if (valid.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function summarizeProgress(found: string[], owned: string[], index: ProgressIndexData): ProgressSummary {
  const valid = cachedValidSets(index);
  const validFound = prune(found, valid.found);
  const validOwned = prune(owned, valid.owned);
  const unknownFound = new Set(found.filter((id) => !valid.found.has(id))).size;
  const unknownOwned = new Set(owned.filter((id) => !valid.owned.has(id))).size;
  return {
    found: validFound.length,
    foundTotal: valid.found.size,
    owned: validOwned.length,
    ownedTotal: valid.owned.size,
    unknownFound,
    unknownOwned,
  };
}

export function pruneUnknown(
  found: string[],
  owned: string[],
  index: ProgressIndexData,
): { found: string[]; owned: string[] } {
  const valid = cachedValidSets(index);
  return {
    found: prune(found, valid.found),
    owned: prune(owned, valid.owned),
  };
}
