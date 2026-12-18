import type { PlaceCategory, PlaceGroup, PlacePoint, PlacesData } from "../../src/data/types.ts";
import type { TextDict } from "./text.ts";
import { normalizeName } from "../../src/lib/norm.ts";

export interface PlacesSpec {
  gtavimapSnapshot: string;
  groups: { id: string; en?: string; zh?: string; color: string; defaultOn: boolean }[];
  landmarkCategories: Record<string, string>;
  /** Categories the map should let players tick even when the dataset marks them non-collectible. */
  trackCategories?: string[];
  /** Categories making up the treasure-hunt set; `groups` pull in every category of a group. */
  treasure?: { groups?: string[]; categories?: string[] };
}

export type Locale = Record<string, string>;

export interface RawMarker {
  key: string;
  x: number;
  y: number;
  hidden?: boolean;
  name?: string;
  nameZh?: string;
  desc?: string;
  i18nKey?: string;
  descriptionI18nKey?: string;
  doorCode?: string;
  collectible?: boolean | null;
  screenshot?: string | string[] | null;
  checklist?: { items?: { labelI18nKey?: string; label?: string }[] }[];
}

export interface RawDatasetCategory {
  key: string;
  group: string;
  collectible?: boolean;
  i18nKey?: string;
  markers: RawMarker[];
}

export interface LandmarkCategory {
  slug: string;
  name: string;
  items: { key: string; name: string; x: number; y: number; area?: string | null }[];
}

export const GTAVIMAP_BASE = "https://jeanropke.github.io/GTAVIMap/";
const AREA_LIMIT_SQ = 400 ** 2;

export const r1 = (v: number) => Math.floor(v * 10 + 0.5) / 10;

function lookup(locale: Locale, key: string | undefined): string | undefined {
  return key && Object.hasOwn(locale, key) ? locale[key] : undefined;
}

export function areaToZh(area: string, dict: TextDict): string {
  return area
    .split(", ")
    .map((p) => dict.enToZh(p) || p)
    .reverse()
    .join(" \u00b7 ");
}

export function nearestAreaFinder(landmarks: LandmarkCategory[]): (x: number, y: number) => string | null {
  const areaPoints: { x: number; y: number; area: string }[] = [];
  for (const c of landmarks) {
    for (const i of c.items) if (i.area) areaPoints.push({ x: i.x, y: i.y, area: i.area });
  }
  return (x, y) => {
    let best: string | null = null;
    let bd = AREA_LIMIT_SQ;
    for (const a of areaPoints) {
      const d = (a.x - x) ** 2 + (a.y - y) ** 2;
      if (d <= bd && (best === null || d < bd)) {
        best = a.area;
        bd = d;
      }
    }
    return best;
  };
}

export function buildPlaces(input: {
  datasets: RawDatasetCategory[][];
  landmarks: LandmarkCategory[];
  en: Locale;
  zh: Locale;
  spec: PlacesSpec;
  dict: TextDict;
  vehicleNames?: Iterable<string>;
}): PlacesData {
  const { en: EN, zh: ZH, spec, dict } = input;
  const vehicleNames = new Set([...(input.vehicleNames ?? [])].map(normalizeName));

  const nearestArea = nearestAreaFinder(input.landmarks);

  const cats = new Map<
    string,
    { group: string; collectible: boolean; i18nKey: string; markers: RawMarker[]; hidden: boolean }
  >();
  for (const dataset of input.datasets) {
    for (const c of dataset) {
      const isNativeVehicle = (c.group || "").startsWith("native_vehicle_");
      if (isNativeVehicle) {
        const categoryName = lookup(EN, `base.${c.i18nKey || c.key}.name`);
        if (!categoryName || !vehicleNames.has(normalizeName(categoryName))) continue;
      }
      const group = isNativeVehicle ? "vehicles" : c.group;
      let e = cats.get(c.key);
      if (!e) {
        e = {
          group,
          collectible: c.collectible === true,
          i18nKey: c.i18nKey || c.key,
          markers: [],
          hidden: isNativeVehicle,
        };
        cats.set(c.key, e);
      }
      const includeHidden = group === "vehicles";
      e.markers.push(...c.markers.filter((m) => includeHidden || !m.hidden));
    }
  }

  const trackSet = new Set(spec.trackCategories ?? []);
  for (const id of trackSet) {
    if (!cats.has(id)) throw new Error(`unknown track category ${JSON.stringify(id)}`);
  }

  const groups = new Map<string, PlaceGroup>();
  for (const g of spec.groups) {
    groups.set(g.id, { id: g.id, en: "", zh: "", color: g.color, defaultOn: g.defaultOn, categories: [] });
  }
  const points: PlacePoint[] = [];

  for (const [ck, c] of cats) {
    const group = groups.get(c.group);
    if (!group) throw new Error(`group ${c.group} not in spec`);
    if (c.markers.length === 0) continue;
    const cen = lookup(EN, `base.${c.i18nKey}.name`);
    if (!cen) throw new Error(`no name for category ${ck}`);
    const czh = lookup(ZH, `base.${c.i18nKey}.name`) || cen;
    const category: PlaceCategory = {
      id: ck,
      en: cen,
      zh: czh,
      count: c.markers.length,
      track: c.collectible || trackSet.has(ck),
    };
    if (c.hidden) category.hidden = true;
    group.categories.push(category);

    for (const m of c.markers) {
      const own = `base.${m.i18nKey || m.key}.name`;
      const ownEn = m.name ?? lookup(EN, own);
      let en: string;
      let zh: string;
      if (ownEn) {
        en = ownEn;
        zh = m.nameZh ?? (lookup(ZH, own) || dict.enToZh(ownEn) || ownEn);
      } else {
        en = lookup(EN, `base.${ck}.marker_name`) || cen;
        zh = lookup(ZH, `base.${ck}.marker_name`) || czh;
      }
      const p: PlacePoint = { k: m.key, c: ck, n: zh, x: r1(m.x), y: r1(m.y), s: "gtavimap" };
      if (en !== zh) p.e = en;
      const area = nearestArea(m.x, m.y);
      if (area) p.a = areaToZh(area, dict);
      const dk = `base.${m.descriptionI18nKey || m.key}.desc`;
      const d = m.desc ?? (lookup(ZH, dk) || lookup(EN, dk));
      if (d) p.d = d;
      const hk = `base.${m.key}.hint`;
      const h = lookup(ZH, hk) || lookup(EN, hk);
      if (h) p.h = h;
      if (m.doorCode) p.code = m.doorCode;
      const cl: string[] = [];
      for (const grp of m.checklist || []) {
        for (const it of grp.items || []) {
          const label = lookup(ZH, it.labelI18nKey) || lookup(EN, it.labelI18nKey) || it.label;
          if (label) cl.push(label);
        }
      }
      if (cl.length) p.cl = cl;
      let sc = m.screenshot;
      if (Array.isArray(sc)) sc = sc.length ? sc[0] : null;
      if (sc) p.p = GTAVIMAP_BASE + sc;
      if ("collectible" in m && (m.collectible === true) !== c.collectible) p.tr = m.collectible === true;
      points.push(p);
    }
  }

  for (const g of spec.groups) {
    const gg = groups.get(g.id)!;
    if (g.id === "landmarks") {
      gg.en = g.en!;
      gg.zh = g.zh!;
      for (const c of input.landmarks) {
        const category: PlaceCategory = {
          id: c.slug,
          en: c.name,
          zh: spec.landmarkCategories[c.slug],
          count: c.items.length,
          track: false,
        };
        gg.categories.push(category);
        for (const i of c.items) {
          const zh = dict.enToZh(i.name) || i.name;
          const p: PlacePoint = { k: i.key, c: c.slug, n: zh, x: i.x, y: i.y, s: "gtadb" };
          if (zh !== i.name) p.e = i.name;
          if (i.area) p.a = areaToZh(i.area, dict);
          points.push(p);
        }
      }
    } else {
      const name = `base.${g.id}.name`;
      const en = lookup(EN, name);
      if (!en) throw new Error(`no name for group ${g.id}`);
      gg.en = en;
      gg.zh = lookup(ZH, name) || en;
    }
  }

  let treasureCategories: string[] | undefined;
  if (spec.treasure) {
    const all = new Map<string, PlaceCategory>();
    for (const g of groups.values()) for (const c of g.categories) all.set(c.id, c);
    const ids = new Set<string>();
    for (const gid of spec.treasure.groups ?? []) {
      const g = groups.get(gid);
      if (!g) throw new Error(`unknown treasure group ${JSON.stringify(gid)}`);
      for (const c of g.categories) ids.add(c.id);
    }
    for (const id of spec.treasure.categories ?? []) ids.add(id);
    for (const id of ids) {
      const c = all.get(id);
      if (!c) throw new Error(`unknown treasure category ${JSON.stringify(id)}`);
      if (!c.track || c.hidden) throw new Error(`treasure category ${JSON.stringify(id)} is not trackable`);
    }
    treasureCategories = [...ids].sort();
  }

  const places: PlacesData = {
    snapshot: spec.gtavimapSnapshot,
    groups: [...groups.values()].filter((g) => g.categories.length > 0),
    points,
  };
  if (treasureCategories) places.treasureCategories = treasureCategories;
  return places;
}
