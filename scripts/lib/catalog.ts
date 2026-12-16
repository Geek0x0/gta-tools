import type {
  BarberItem,
  CatalogData,
  Character,
  ClothingItem,
  ClothingVariant,
  TattooItem,
} from "../../src/data/types.ts";

export interface CatalogTaxonomy {
  characterTags: Record<string, Character>;
  clothing: {
    sections: { id: string; prefixes: string[] }[];
    subs: Record<string, { id: string; match: string }[]>;
  };
  colors: { id: string; words: string[] }[];
  barber: {
    categories: { id: string; prefix: string | null }[];
    rootCharacters: Record<string, Character>;
    creativeSegment: string;
    subs: { id: string; match: string | null }[];
  };
  tattoos: { parts: { id: string; match: string | null }[] };
}

export interface RawItem {
  item: string;
  name: string | null;
  names: Record<string, string> | null;
  category_name: string | null;
  menu_paths: string[] | null;
  price: number | null;
  tags: string[] | null;
  type_label: string | null;
}

export interface RawClothingGroup {
  id: string;
  name: string;
  names: Record<string, string> | null;
  category_name: string | null;
  variants: { item: string; variant: string | null; price: number | null }[];
}

export const CATALOG_BUILD = "1.0.2.1";

function character(row: RawItem, tax: CatalogTaxonomy): Character | null {
  const tags = row.tags ?? [];
  for (const want of ["J", "L"] as const) {
    if (tags.some((t) => tax.characterTags[t] === want)) return want;
  }
  return null;
}

function zhOf(row: RawItem): string | null {
  return row.names?.["zh-Hans"] ?? null;
}

function variantZh(row: RawItem, en: string): string {
  const zh = zhOf(row);
  if (zh && (zh.endsWith(")") || zh.endsWith("）"))) {
    const open = Math.max(zh.lastIndexOf(" ("), zh.lastIndexOf("（"));
    if (open >= 0) {
      const inner = zh.slice(open + (zh[open] === " " ? 2 : 1), -1);
      if (inner) return inner;
    }
  }
  return en;
}

export function colorsOf(variantEn: string, colors: CatalogTaxonomy["colors"]): string[] {
  const wordColor = new Map<string, string>();
  for (const c of colors) for (const w of c.words) wordColor.set(w, c.id);
  const found = new Set<string>();
  for (const w of variantEn.toLowerCase().match(/[a-z\u00e0-\u00ff]+/g) ?? []) {
    const id = wordColor.get(w);
    if (id) found.add(id);
  }
  return colors.map((c) => c.id).filter((id) => found.has(id));
}

export function buildClothing(groups: RawClothingGroup[], rows: RawItem[], tax: CatalogTaxonomy): ClothingItem[] {
  const byItem = new Map(rows.map((r) => [r.item, r]));
  const out: ClothingItem[] = [];
  for (const g of groups) {
    const variantRows = g.variants.map((v) => ({ v, row: byItem.get(v.item) }));
    if (!variantRows.some((x) => x.row?.name != null)) continue;

    const catName = g.category_name ?? "";
    const sec =
      tax.clothing.sections.find((s) => s.prefixes.some((p) => catName.startsWith(p)))?.id ?? "other";

    const subs = tax.clothing.subs[sec] ?? [];
    let sub: string | null = null;
    for (const { row } of variantRows) {
      for (const path of row?.menu_paths ?? []) {
        if (!path.startsWith("Wardrobe > ")) continue;
        const seg = path.split(" > ")[2];
        const hit = subs.find((s) => s.match === seg);
        if (hit) {
          sub = hit.id;
          break;
        }
      }
      if (sub) break;
    }
    if (!sub && sec === "accessories" && variantRows.some(({ row }) => row?.name && /\bwatch\b/i.test(row.name))) {
      sub = "watches";
    }

    const v: ClothingVariant[] = variantRows.map(({ v: gv, row }) => {
      const en = gv.variant ?? "";
      const variant: ClothingVariant = {
        id: gv.item,
        en,
        zh: row ? variantZh(row, en) : en,
        p: gv.price ?? null,
        ch: row ? character(row, tax) : null,
      };
      const col = colorsOf(en, tax.colors);
      if (col.length) variant.col = col;
      return variant;
    });

    out.push({ id: g.id, en: g.name, zh: g.names?.["zh-Hans"] ?? g.name, sec, sub: sub ?? "other", v });
  }
  return out;
}

function barberCharacter(row: RawItem, paths: string[], tax: CatalogTaxonomy): Character | null {
  const roots = new Set(paths.map((p) => p.split(" > ")[0]));
  const chs = new Set<Character>();
  for (const root of roots) {
    if (Object.hasOwn(tax.barber.rootCharacters, root)) chs.add(tax.barber.rootCharacters[root]);
  }
  if (chs.size === 1) return [...chs][0];
  if (chs.size > 1) return null;
  return character(row, tax);
}

export function buildBarber(rows: RawItem[], tax: CatalogTaxonomy): BarberItem[] {
  const out: BarberItem[] = [];
  for (const r of rows) {
    if (r.name == null) continue;
    const catName = r.category_name ?? "";
    const cat = tax.barber.categories.find((c) => c.prefix != null && catName.startsWith(c.prefix))?.id ?? "other";
    const paths = r.menu_paths ?? [];
    let sub = "other";
    if (paths.length) {
      const segs = paths[0].split(" > ");
      if (segs.length > 1 && segs[1] === tax.barber.creativeSegment) sub = "creative";
      else if (segs.length > 2) sub = tax.barber.subs.find((s) => s.match === segs[2])?.id ?? "other";
    }
    out.push({
      id: r.item,
      en: r.name,
      zh: zhOf(r) || r.name,
      cat,
      sub,
      p: r.price ?? null,
      ch: barberCharacter(r, paths, tax),
    });
  }
  return out;
}

export function buildTattoos(rows: RawItem[], tax: CatalogTaxonomy): TattooItem[] {
  const byKey = new Map<string, TattooItem>();
  for (const r of rows) {
    if (r.name == null) continue;
    const segs = (r.menu_paths?.[0] ?? "").split(" > ");
    const next = segs[segs.indexOf("Tattoos") + 1];
    const part = segs.includes("Tattoos") ? tax.tattoos.parts.find((p) => p.match === next)?.id ?? "other" : "other";
    const key = `${r.name}\u0000${part}`;
    let t = byKey.get(key);
    if (!t) {
      t = { id: r.item, en: r.name, zh: zhOf(r) ?? r.name, part, v: [] };
      byKey.set(key, t);
    }
    t.v.push({ id: r.item, type: r.type_label ?? null, p: r.price as number });
  }
  return [...byKey.values()];
}

export function buildCatalog(input: {
  clothingGroups: RawClothingGroup[];
  clothing: RawItem[];
  barber: RawItem[];
  tattoos: RawItem[];
  taxonomy: CatalogTaxonomy;
}): CatalogData {
  const tax = input.taxonomy;
  return {
    build: CATALOG_BUILD,
    clothing: buildClothing(input.clothingGroups, input.clothing, tax),
    barber: buildBarber(input.barber, tax),
    tattoos: buildTattoos(input.tattoos, tax),
  };
}
