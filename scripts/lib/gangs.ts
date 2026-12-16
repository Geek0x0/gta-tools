import type { Gang, GangsData, PlaceGroup, PlacePoint } from "../../src/data/types.ts";
import { norm } from "../../src/lib/norm.ts";
import type { TextDict } from "./text.ts";

export interface RawGangOp {
  id: string;
  name: string;
  description: string;
  filter: string;
  labels?: { name?: string; description?: string } | null;
  counters?: { label: string; maxValue?: number | null }[] | null;
}

export interface GangsSpec {
  placeAliases: Record<string, string>;
}

const gangKey = (s: string) => norm(s.replace(/^the\s+/i, ""));

export function buildGangs(
  rows: RawGangOp[],
  groups: PlaceGroup[],
  points: PlacePoint[],
  spec: GangsSpec,
  dict: TextDict,
): GangsData {
  const opsGroup = groups.find((g) => g.id === "illegal_operations");
  const catsByGang = new Map((opsGroup?.categories ?? []).map((c) => [gangKey(c.en), c]));
  const opsCats = new Set((opsGroup?.categories ?? []).map((c) => c.id));
  const places = new Map<string, string>();
  for (const p of points) {
    if (!opsCats.has(p.c)) continue;
    const key = norm(p.e || p.n);
    if (!places.has(key)) places.set(key, p.k);
  }

  const gangs = new Map<string, Gang>();
  for (const r of rows) {
    let g = gangs.get(r.filter);
    if (!g) {
      const cat = catsByGang.get(gangKey(r.filter));
      g = { en: r.filter, zh: cat?.zh || dict.enToZh(r.filter) || r.filter, ops: [] };
      gangs.set(r.filter, g);
    }
    const counter = (r.counters || []).find((c) => c.label === "Key Valuables Found");
    const labels = r.labels || {};
    g.ops.push({
      id: r.id,
      en: r.name,
      zh: dict.zhByLabel(labels.name) || r.name,
      desc: dict.zhByLabel(labels.description) || r.description,
      valuables: counter?.maxValue ?? null,
      place: places.get(norm(spec.placeAliases[r.name] ?? r.name)) ?? null,
    });
  }
  return { gangs: [...gangs.values()] };
}
