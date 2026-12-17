import { norm } from "./norm";
import type { Character } from "../data/types";

export interface VcColour {
  name: string | null;
  price: number | null;
  image: string | null;
}

export interface VcClothing {
  slug: string;
  name: string;
  category: string;
  character: "Jason" | "Lucia" | null;
  price: number | null;
  price_max: number | null;
  image: string | null;
  colours: VcColour[];
  url: string;
}

export interface VcGang {
  slug: string;
  name: string;
  url: string;
  members: { name: string; slug: string }[];
  allies: string[];
}

interface VcList<T> {
  data: T[];
  meta: { total: number; limit: number; offset: number; next: string | null };
}

const PAGE = 200;
const CHARACTER_NAME: Record<Character, "Jason" | "Lucia"> = { J: "Jason", L: "Lucia" };

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

// Keep a promise cached only while it is in flight or succeeded; a null (failed) result is dropped so the next call retries.
function memo<T>(p: Promise<T | null>, drop: () => void): Promise<T | null> {
  void p.then((r) => {
    if (r === null) drop();
  });
  return p;
}

let clothing: Promise<VcClothing[] | null> | null = null;
let gangs: Promise<VcGang[] | null> | null = null;

export function loadVcClothing(): Promise<VcClothing[] | null> {
  clothing ??= memo((async () => {
    const all: VcClothing[] = [];
    for (let offset = 0; ; offset += PAGE) {
      const page = await getJson<VcList<VcClothing>>(`/api/vc/clothing/?limit=${PAGE}&offset=${offset}`);
      if (!page) return null;
      all.push(...page.data);
      if (page.meta.next === null || page.data.length === 0) return all;
    }
  })(), () => (clothing = null));
  return clothing;
}

export function loadVcGangs(): Promise<VcGang[] | null> {
  gangs ??= memo(
    getJson<{ data: VcGang[] }>(`/api/vc/gangs/?limit=${PAGE}`).then((r) => r?.data ?? null),
    () => (gangs = null),
  );
  return gangs;
}

export type VcIndex = Map<string, VcClothing[]>;

export function buildVcIndex(list: VcClothing[]): VcIndex {
  const index: VcIndex = new Map();
  for (const c of list) {
    const key = norm(c.name);
    const bucket = index.get(key);
    if (bucket) bucket.push(c);
    else index.set(key, [c]);
  }
  return index;
}

function pickEntry(entries: VcClothing[] | undefined, ch: Character | null): VcClothing | null {
  if (!entries?.length) return null;
  const want = ch ? CHARACTER_NAME[ch] : null;
  return (want && entries.find((e) => e.character === want)) || entries[0];
}

export function itemThumb(index: VcIndex, en: string, ch: Character | null): string | null {
  return pickEntry(index.get(norm(en))?.filter((e) => e.image), ch)?.image ?? null;
}

export function variantImage(index: VcIndex, itemEn: string, variantEn: string, ch: Character | null): string | null {
  const entries = index.get(norm(itemEn));
  if (!entries) return null;
  const key = norm(variantEn);
  const withColour = entries.filter((e) => e.colours.some((c) => c.name != null && norm(c.name) === key));
  const entry = pickEntry(withColour, ch);
  return entry?.colours.find((c) => c.name != null && norm(c.name) === key)?.image ?? null;
}

function gangKey(name: string): string {
  return norm(name.replace(/^the\s+/i, ""));
}

export function findVcGang(list: VcGang[], name: string): VcGang | null {
  const key = gangKey(name);
  return list.find((g) => gangKey(g.name) === key) ?? null;
}

export interface VcVehicleSummary {
  slug: string;
  name: string;
  make: string | null;
  full_name: string;
  image: string | null;
}

export interface VcVehicleImages {
  default: string | null;
  configurations: { colour: string; image: string }[];
}

let vehicles: Promise<VcVehicleSummary[] | null> | null = null;
const vehicleDetails = new Map<string, Promise<VcVehicleImages | null>>();

export function loadVcVehicles(): Promise<VcVehicleSummary[] | null> {
  vehicles ??= memo((async () => {
    const all: VcVehicleSummary[] = [];
    for (let offset = 0; ; offset += PAGE) {
      const page = await getJson<VcList<VcVehicleSummary>>(`/api/vc/vehicles/?limit=${PAGE}&offset=${offset}`);
      if (!page) return null;
      all.push(...page.data);
      if (page.meta.next === null || page.data.length === 0) return all;
    }
  })(), () => (vehicles = null));
  return vehicles;
}

export function loadVcVehicle(slug: string): Promise<VcVehicleImages | null> {
  let p = vehicleDetails.get(slug);
  if (!p) {
    p = getJson<{ data: { images?: { default: string | null; configurations?: { colour: string | null; image: string }[] } } }>(
      `/api/vc/vehicles/${slug}/`,
    ).then((r) => {
      const images = r?.data.images;
      if (!images) return null;
      return {
        default: images.default,
        configurations: (images.configurations ?? []).filter((c): c is { colour: string; image: string } => !!c.colour),
      };
    });
    vehicleDetails.set(slug, memo(p, () => vehicleDetails.delete(slug)));
  }
  return p;
}

export function vehicleKey(name: string): string {
  return (name.toLowerCase().match(/[a-z0-9]+/g) ?? []).sort().join(" ");
}

export type VcVehicleIndex = Map<string, VcVehicleSummary>;

export function buildVehicleIndex(list: VcVehicleSummary[]): VcVehicleIndex {
  const index: VcVehicleIndex = new Map();
  for (const v of list) {
    const key = vehicleKey(v.full_name);
    const existing = index.get(key);
    if (!existing || (!existing.image && v.image)) index.set(key, v);
  }
  return index;
}

export function findVcVehicle(index: VcVehicleIndex, en: string, group: string): VcVehicleSummary | null {
  return group === "Standout" ? null : (index.get(vehicleKey(en)) ?? null);
}
