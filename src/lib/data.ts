import { useEffect, useState } from "react";
import type {
  AnimalsData,
  CatalogData,
  CheatsData,
  GangsData,
  PlacesData,
  RegionsData,
  StoresData,
  StoryData,
  StoryGuideData,
  VehiclesData,
  WeaponsData,
} from "../data/types";

const cache = new Map<string, Promise<unknown>>();

function load<T>(name: string): Promise<T> {
  let p = cache.get(name) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`/data/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.json() as Promise<T>;
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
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

export function useAsync<T>(loader: () => Promise<T>): { data: T | null; error: boolean } {
  const [state, setState] = useState<{ data: T | null; error: boolean }>({ data: null, error: false });
  useEffect(() => {
    let live = true;
    loader().then(
      (data) => live && setState({ data, error: false }),
      () => live && setState({ data: null, error: true }),
    );
    return () => {
      live = false;
    };
  }, [loader]);
  return state;
}
