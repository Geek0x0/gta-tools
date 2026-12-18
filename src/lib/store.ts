import { useSyncExternalStore } from "react";
import { PLATINUM_REQUIREMENTS } from "../data/platinum";

export type BaseMap = "map" | "night" | "aerial";

export interface Progress {
  found: string[];
  owned: string[];
  cats: string[] | null;
  base: BaseMap;
  labels: boolean;
  platinumManual: Record<string, number>;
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

const PLATINUM_TARGETS = new Map(PLATINUM_REQUIREMENTS.map((req) => [req.id, req.target]));

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function isValidManualValue(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0;
}

function parseManual(v: unknown, dropInvalid = false): Record<string, number> | null {
  if (!isPlainObject(v)) return null;
  const entries = Object.entries(v);
  // validate every entry before dropping or clamping anything
  if (!dropInvalid && entries.some(([, n]) => !isValidManualValue(n))) return null;
  const out: Record<string, number> = {};
  for (const [id, n] of entries) {
    if (!isValidManualValue(n)) continue;
    const target = PLATINUM_TARGETS.get(id);
    if (target === undefined) continue;
    out[id] = Math.min(Math.floor(n), Math.max(target, 0));
  }
  return out;
}

function load(): Progress {
  const empty: Progress = { found: [], owned: [], cats: null, base: "map", labels: true, platinumManual: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Progress> | null;
    if (!raw) return empty;
    return {
      found: isStrings(raw.found) ? unique(raw.found) : [],
      owned: isStrings(raw.owned) ? unique(raw.owned) : [],
      cats: isStrings(raw.cats) ? unique(raw.cats) : null,
      base: raw.base === "aerial" || raw.base === "night" ? raw.base : "map",
      labels: raw.labels !== false,
      platinumManual: parseManual(raw.platinumManual, true) ?? {},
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

export function setPlatinumManual(id: string, value: number, target: number): boolean {
  const n = Number.isFinite(value) ? Math.floor(value) : 0;
  const clamped = Math.min(Math.max(n, 0), Math.max(target, 0));
  return commit({ ...state, platinumManual: { ...state.platinumManual, [id]: clamped } });
}

export function exportJson(): {
  app: "gta-tools";
  version: 1;
  found: string[];
  owned: string[];
  platinumManual?: Record<string, number>;
} {
  const base = { app: "gta-tools" as const, version: 1 as const, found: state.found, owned: state.owned };
  return Object.keys(state.platinumManual).length > 0
    ? { ...base, platinumManual: state.platinumManual }
    : base;
}

export function parseImport(
  obj: unknown,
): {
  app: "gta-tools";
  version: 1;
  found: string[];
  owned: string[];
  platinumManual: Record<string, number>;
} | null {
  const o = obj as {
    app?: unknown;
    version?: unknown;
    found?: unknown;
    owned?: unknown;
    platinumManual?: unknown;
  } | null;
  if (!o || o.app !== "gta-tools" || o.version !== 1 || !isStrings(o.found) || !isStrings(o.owned)) {
    return null;
  }
  const platinumManual = o.platinumManual === undefined ? {} : parseManual(o.platinumManual);
  if (!platinumManual) return null;
  return {
    app: "gta-tools",
    version: 1,
    found: unique(o.found),
    owned: unique(o.owned),
    platinumManual,
  };
}

export function importJson(obj: unknown, mode: ImportMode = "replace"): ImportResult {
  const parsed = parseImport(obj);
  if (!parsed) return { ok: false, reason: "invalid" };
  const found = mode === "merge" ? [...new Set([...state.found, ...parsed.found])] : parsed.found;
  const owned = mode === "merge" ? [...new Set([...state.owned, ...parsed.owned])] : parsed.owned;
  const platinumManual: Record<string, number> = {};
  if (mode === "merge") {
    Object.assign(platinumManual, state.platinumManual);
    for (const [id, value] of Object.entries(parsed.platinumManual)) {
      platinumManual[id] = Math.max(state.platinumManual[id] ?? 0, value);
    }
  } else {
    Object.assign(platinumManual, parsed.platinumManual);
  }
  const ok = commit({ ...state, found, owned, platinumManual });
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
  return commit({ ...state, found: [], owned: [], cats: null, platinumManual: {} });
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
