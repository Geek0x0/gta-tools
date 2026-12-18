import { useSyncExternalStore } from "react";

export type BaseMap = "map" | "night" | "aerial";

export interface Progress {
  found: string[];
  owned: string[];
  cats: string[] | null;
  base: BaseMap;
  labels: boolean;
}

export type ImportResult = { ok: true } | { ok: false; reason: "invalid" | "storage" };

export type ImportMode = "replace" | "merge";

const KEY = "gta-tools:v1";
const LAST_EXPORT_KEY = "gta-tools:last-export";
const listeners = new Set<() => void>();
const storageListeners = new Set<() => void>();
let storageError: string | null = null;

function isStrings(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

function load(): Progress {
  const empty: Progress = { found: [], owned: [], cats: null, base: "map", labels: true };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Progress> | null;
    if (!raw) return empty;
    return {
      found: isStrings(raw.found) ? unique(raw.found) : [],
      owned: isStrings(raw.owned) ? unique(raw.owned) : [],
      cats: isStrings(raw.cats) ? unique(raw.cats) : null,
      base: raw.base === "aerial" || raw.base === "night" ? raw.base : "map",
      labels: raw.labels !== false,
    };
  } catch {
    return empty;
  }
}

let state: Progress = load();

function commit(next: Progress): boolean {
  state = next;
  let ok = false;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    storageError = null;
    ok = true;
  } catch (err) {
    storageError = err instanceof Error ? err.message : String(err);
  }
  listeners.forEach((l) => l());
  storageListeners.forEach((l) => l());
  return ok;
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

export function toggleFound(key: string): boolean {
  return commit({ ...state, found: toggle(state.found, key) });
}

export function toggleOwned(id: string): boolean {
  return commit({ ...state, owned: toggle(state.owned, id) });
}

export function setOwnedMany(ids: string[], on: boolean): boolean {
  const next = new Set(state.owned);
  if (on) for (const id of ids) next.add(id);
  else for (const id of ids) next.delete(id);
  return commit({ ...state, owned: [...next] });
}

export function setCats(cats: string[] | null): boolean {
  return commit({ ...state, cats });
}

export function setBase(base: BaseMap): boolean {
  return commit({ ...state, base });
}

export function setLabels(labels: boolean): boolean {
  return commit({ ...state, labels });
}

export function exportJson(): { app: "gta-tools"; version: 1; found: string[]; owned: string[] } {
  return { app: "gta-tools", version: 1, found: state.found, owned: state.owned };
}

export function parseImport(
  obj: unknown,
): { app: "gta-tools"; version: 1; found: string[]; owned: string[] } | null {
  const o = obj as { app?: unknown; version?: unknown; found?: unknown; owned?: unknown } | null;
  if (!o || o.app !== "gta-tools" || o.version !== 1 || !isStrings(o.found) || !isStrings(o.owned)) {
    return null;
  }
  return { app: "gta-tools", version: 1, found: unique(o.found), owned: unique(o.owned) };
}

export function importJson(obj: unknown, mode: ImportMode = "replace"): ImportResult {
  const parsed = parseImport(obj);
  if (!parsed) return { ok: false, reason: "invalid" };
  const found = mode === "merge" ? [...new Set([...state.found, ...parsed.found])] : parsed.found;
  const owned = mode === "merge" ? [...new Set([...state.owned, ...parsed.owned])] : parsed.owned;
  const ok = commit({ ...state, found, owned });
  return ok ? { ok: true } : { ok: false, reason: "storage" };
}

export function getLastExport(): string | null {
  try {
    return localStorage.getItem(LAST_EXPORT_KEY);
  } catch {
    return null;
  }
}

export function markExported(): string | null {
  const timestamp = new Date().toISOString();
  try {
    localStorage.setItem(LAST_EXPORT_KEY, timestamp);
    return timestamp;
  } catch {
    return null;
  }
}

export function pruneProgress(validFound: ReadonlySet<string>, validOwned: ReadonlySet<string>): boolean {
  return commit({
    ...state,
    found: state.found.filter((id) => validFound.has(id)),
    owned: state.owned.filter((id) => validOwned.has(id)),
  });
}

export function reset(): boolean {
  return commit({ ...state, found: [], owned: [], cats: null });
}

export function getStorageError(): string | null {
  return storageError;
}

export function useStorageError(): string | null {
  return useSyncExternalStore(
    (cb) => {
      storageListeners.add(cb);
      return () => storageListeners.delete(cb);
    },
    () => storageError,
    () => storageError,
  );
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}
