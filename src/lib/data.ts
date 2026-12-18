import { useCallback, useEffect, useState } from "react";
import type {
  AnimalsData,
  CatalogData,
  CheatsData,
  GangsData,
  PlacesData,
  ProgressIndexData,
  RegionsData,
  SearchDocType,
  SearchIndexData,
  StoresData,
  StoryData,
  StoryGuideData,
  VehiclesData,
  WeaponsData,
} from "../data/types";

export const REQUEST_TIMEOUT_MS = 10_000;

export async function fetchJson<T>(name: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/data/${name}.json`, { signal: controller.signal });
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    if (controller.signal.aborted) throw new Error(`${name}: timeout`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

const cache = new Map<string, Promise<unknown>>();

function load<T>(name: string, validate?: (raw: unknown) => T): Promise<T> {
  let p = cache.get(name) as Promise<T> | undefined;
  if (!p) {
    p = fetchJson<unknown>(name).then((raw) => (validate ? validate(raw) : (raw as T)));
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function validateProgressIndex(raw: unknown): ProgressIndexData {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("progress-index: invalid shape");
  }
  const value = raw as Record<string, unknown>;
  const trackable = value.trackable;
  if (
    typeof value.snapshot !== "string" ||
    typeof trackable !== "object" ||
    trackable === null ||
    Array.isArray(trackable) ||
    !Object.values(trackable).every(isStringArray) ||
    !isStringArray(value.ownable)
  ) {
    throw new Error("progress-index: invalid shape");
  }
  return raw as ProgressIndexData;
}

const SEARCH_TYPES: readonly SearchDocType[] = ["p", "c", "l", "b", "t", "v", "w", "a", "x"];

function isSearchDoc(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 6 &&
    value.every((item) => typeof item === "string") &&
    SEARCH_TYPES.includes(value[0] as SearchDocType)
  );
}

function validateSearchIndex(raw: unknown): SearchIndexData {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("search-index: invalid shape");
  }
  const value = raw as Record<string, unknown>;
  if (
    value.version !== 1 ||
    typeof value.snapshot !== "string" ||
    !Array.isArray(value.docs) ||
    !value.docs.every(isSearchDoc)
  ) {
    throw new Error("search-index: invalid shape");
  }
  return raw as SearchIndexData;
}

export const loadPlaces = () => load<PlacesData>("places");
export const loadCatalog = () => load<CatalogData>("catalog");
export const loadGangs = () => load<GangsData>("gangs");
export const loadCheats = () => load<CheatsData>("cheats");
export const loadAnimals = () => load<AnimalsData>("animals");
export const loadVehicles = () => load<VehiclesData>("vehicles");
export const loadWeapons = () => load<WeaponsData>("weapons");
export const loadStory = () => load<StoryData>("story");
export const loadStoryGuide = () => load<StoryGuideData>("story-guide");
export const loadRegions = () => load<RegionsData>("regions");
export const loadStores = () => load<StoresData>("stores");
export const loadProgressIndex = () => load<ProgressIndexData>("progress-index", validateProgressIndex);
export const loadSearchIndex = () => load<SearchIndexData>("search-index", validateSearchIndex);

export interface AsyncResult<T> {
  data: T | null;
  error: boolean;
  loading: boolean;
  retry: () => void;
}

export function useAsync<T>(loader: (() => Promise<T>) | null): AsyncResult<T> {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    loader: (() => Promise<T>) | null;
    attempt: number;
    data: T | null;
    error: boolean;
    loading: boolean;
  }>({
    loader,
    attempt: 0,
    data: null,
    error: false,
    loading: loader !== null,
  });

  if (state.loader !== loader || state.attempt !== attempt) {
    setState({
      loader,
      attempt,
      data: null,
      error: false,
      loading: loader !== null,
    });
  }

  useEffect(() => {
    if (!loader) return;
    let live = true;
    loader().then(
      (data) => live && setState((prev) => ({ ...prev, data, error: false, loading: false })),
      () => live && setState((prev) => ({ ...prev, data: null, error: true, loading: false })),
    );
    return () => {
      live = false;
    };
  }, [loader, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  if (!loader) return { data: null, error: false, loading: false, retry };
  return { data: state.data, error: state.error, loading: state.loading, retry };
}
