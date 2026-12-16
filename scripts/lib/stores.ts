import type { PlaceGroup, PlacePoint, Store, StoresData } from "../../src/data/types.ts";
import { areaToZh, r1 } from "./places.ts";
import type { TextDict } from "./text.ts";

export interface RawShop {
  name: string;
  shop_id: string;
  shop_type?: string;
  x?: number | null;
  y?: number | null;
  stock_categories?: string[] | null;
  stock_menus_by_type?: string[] | null;
}

export interface StoresSpec {
  menuSets: string[];
  types: { id: string }[];
  placeGroup: string;
  placeMaxDistance: number;
  catZh: Record<string, string>;
  unnamedPattern: string;
  unnamedBrand: string;
}

export function buildStores(
  rows: RawShop[],
  groups: PlaceGroup[],
  points: PlacePoint[],
  spec: StoresSpec,
  nearestArea: (x: number, y: number) => string | null,
  dict: TextDict,
): StoresData {
  const typeIds = new Set(spec.types.map((t) => t.id));
  const styleIds = new Set(groups.filter((g) => g.id === spec.placeGroup).flatMap((g) => g.categories.map((c) => c.id)));
  const stylePoints = points.filter((p) => styleIds.has(p.c));
  const maxSq = spec.placeMaxDistance ** 2;
  const unnamed = new RegExp(spec.unnamedPattern);

  const stores: Store[] = [];
  for (const r of rows) {
    if (r.x == null || r.y == null || !r.shop_type || !typeIds.has(r.shop_type)) continue;
    if (!(r.stock_menus_by_type || []).some((m) => spec.menuSets.includes(m))) continue;
    let best: PlacePoint | null = null;
    let bd = maxSq;
    for (const p of stylePoints) {
      const d = (p.x - r.x) ** 2 + (p.y - r.y) ** 2;
      if (d <= bd && (best === null || d < bd)) {
        best = p;
        bd = d;
      }
    }
    const placeZh = best && /[\u4e00-\u9fff]/.test(best.n) ? best.n : null;
    const s: Store = {
      id: r.shop_id,
      en: r.name,
      zh: placeZh || dict.enToZh(r.name) || r.name,
      brand: unnamed.test(r.name) ? spec.unnamedBrand : dict.enToZh(r.name) || r.name,
      type: r.shop_type,
      x: r1(r.x),
      y: r1(r.y),
      place: best ? best.k : null,
      cats: (r.stock_categories || []).map((c) => dict.enToZh(c) || spec.catZh[c] || c),
    };
    const a = nearestArea(r.x, r.y);
    if (a) s.a = areaToZh(a, dict);
    stores.push(s);
  }
  return { stores };
}
