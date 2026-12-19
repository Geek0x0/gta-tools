import type { SearchDocType, SearchIndexData } from "../data/types";

/** Per-type cap so one entity type cannot crowd out the rest of the suggestions. */
export const SEARCH_TYPE_CAP = 8;
export const SEARCH_DEFAULT_LIMIT = 30;

const TYPE_ORDER: Record<SearchDocType, number> = {
  p: 0,
  c: 1,
  l: 2,
  b: 3,
  t: 4,
  v: 5,
  w: 6,
  a: 7,
  x: 8,
};

export interface SearchEntry {
  type: SearchDocType;
  name: string;
  en: string;
  group: string;
  route: string;
  /** Normalized concatenation of every searchable field. */
  hay: string;
}

export interface SearchHit {
  entry: SearchEntry;
  score: number;
  /** Number of matching entries that render identically and collapse into this hit. */
  count: number;
}

/**
 * Folds text into a comparable haystack: compatibility-normalizes, strips
 * combining marks (full-width forms, accents), lowercases, then removes
 * whitespace, punctuation and symbols. CJK characters are never removed.
 */
export function normalizeSearchText(value: string): string {
  return String(value || "")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

export function decodeSearchIndex(data: SearchIndexData): SearchEntry[] {
  return data.docs.map(([type, name, en, group, route, aliases]) => ({
    type,
    name,
    en,
    group,
    route,
    hay: normalizeSearchText([name, en, group, aliases].join(" ")),
  }));
}

export function searchEntries(
  entries: SearchEntry[],
  query: string,
  limit: number = SEARCH_DEFAULT_LIMIT,
): SearchHit[] {
  const q = normalizeSearchText(query);
  if (!q || limit <= 0) return [];

  const scored: Omit<SearchHit, "count">[] = [];
  for (const entry of entries) {
    const score = entry.hay.startsWith(q) ? 0 : entry.hay.includes(q) ? 1 : -1;
    if (score >= 0) scored.push({ entry, score });
  }

  scored.sort(
    (a, b) =>
      a.score - b.score ||
      a.entry.hay.length - b.entry.hay.length ||
      TYPE_ORDER[a.entry.type] - TYPE_ORDER[b.entry.type] ||
      a.entry.name.localeCompare(b.entry.name),
  );

  const hits: SearchHit[] = [];
  const byKey = new Map<string, SearchHit>();
  const perType = new Map<SearchDocType, number>();
  for (const { entry, score } of scored) {
    const e = entry;
    const key = JSON.stringify([e.type, e.name, e.en, e.group]);
    const dup = byKey.get(key);
    if (dup) {
      dup.count++;
      continue;
    }
    if (hits.length >= limit) continue;
    const taken = perType.get(e.type) ?? 0;
    if (taken >= SEARCH_TYPE_CAP) continue;
    perType.set(e.type, taken + 1);
    const hit = { entry, score, count: 1 };
    byKey.set(key, hit);
    hits.push(hit);
  }
  return hits;
}
