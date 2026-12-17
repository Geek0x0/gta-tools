import { useSyncExternalStore } from "react";

export type BaseMap = "map" | "night" | "aerial";

export interface Progress {
  found: string[];
  owned: string[];
  cats: string[] | null;
  base: BaseMap;
  labels: boolean;
}

const KEY = "gta-tools:v1";
const listeners = new Set<() => void>();

function isStrings(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

function load(): Progress {
  const empty: Progress = { found: [], owned: [], cats: null, base: "map", labels: true };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Progress> | null;
    if (!raw) return empty;
    return {
      found: isStrings(raw.found) ? raw.found : [],
      owned: isStrings(raw.owned) ? raw.owned : [],
      cats: isStrings(raw.cats) ? raw.cats : null,
      base: raw.base === "aerial" || raw.base === "night" ? raw.base : "map",
      labels: raw.labels !== false,
    };
  } catch {
    return empty;
  }
}

let state: Progress = load();

function commit(next: Progress): void {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable or full: keep in-memory state only
  }
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  // another tab wrote the store: reload so our next write builds on the latest data
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY && e.key !== null) return;
    state = load();
    listeners.forEach((l) => l());
  });
}

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function toggleFound(key: string): void {
  commit({ ...state, found: toggle(state.found, key) });
}

export function toggleOwned(id: string): void {
  commit({ ...state, owned: toggle(state.owned, id) });
}

export function setOwnedMany(ids: string[], on: boolean): void {
  const next = new Set(state.owned);
  if (on) for (const id of ids) next.add(id);
  else for (const id of ids) next.delete(id);
  commit({ ...state, owned: [...next] });
}

export function setCats(cats: string[] | null): void {
  commit({ ...state, cats });
}

export function setBase(base: BaseMap): void {
  commit({ ...state, base });
}

export function setLabels(labels: boolean): void {
  commit({ ...state, labels });
}

export function exportJson(): { app: "gta-tools"; version: 1; found: string[]; owned: string[] } {
  return { app: "gta-tools", version: 1, found: state.found, owned: state.owned };
}

export function importJson(obj: unknown): boolean {
  const o = obj as { app?: unknown; version?: unknown; found?: unknown; owned?: unknown } | null;
  if (!o || o.app !== "gta-tools" || o.version !== 1 || !isStrings(o.found) || !isStrings(o.owned)) return false;
  commit({ ...state, found: o.found, owned: o.owned });
  return true;
}

export function reset(): void {
  commit({ ...state, found: [], owned: [], cats: null });
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}
