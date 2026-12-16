import type { Chapter, Mission, RegionsData, StoryData } from "../../src/data/types.ts";
import { r1 } from "./places.ts";
import type { TextDict } from "./text.ts";

export interface RawStoryMission {
  chapter?: number | null;
  chapter_name?: string;
}

export interface RawObjective {
  root: string;
  lines: { hash: string; text: string; kind: string }[];
}

export interface RawRecap {
  id: string;
  name: string;
  description: string;
  filter: string;
  labels?: { name?: string; description?: string } | null;
}

export function buildStory(
  missions: RawStoryMission[],
  objectiveRows: RawObjective[],
  recap: RawRecap[],
  dict: TextDict,
): StoryData {
  const chapterNames = new Map<number, string>();
  for (const m of missions) {
    if (m.chapter != null && !chapterNames.has(m.chapter)) chapterNames.set(m.chapter, m.chapter_name!);
  }
  const objectives = new Map(objectiveRows.map((o) => [o.root.toLowerCase(), o]));

  const chapters = new Map<number, Chapter>();
  for (const r of recap) {
    const match = /^Chapter (\d+)$/.exec(r.filter);
    if (!match) throw new Error(`Unexpected story filter ${r.filter}`);
    const n = Number(match[1]);
    let ch = chapters.get(n);
    if (!ch) {
      const en = chapterNames.get(n);
      if (en === undefined) throw new Error(`No name for chapter ${n}`);
      ch = { n, en, missions: [] };
      chapters.set(n, ch);
    }
    const labels = r.labels || {};
    const mission: Mission = {
      id: r.id,
      en: r.name,
      zh: dict.zhByLabel(labels.name) || r.name,
      desc: dict.zhByLabel(labels.description) || r.description,
    };
    const o = objectives.get(r.id.toLowerCase());
    if (o) {
      for (const [kind, key] of [
        ["objective", "obj"],
        ["fail", "fail"],
      ] as const) {
        const seen: string[] = [];
        for (const line of o.lines) {
          if (line.kind !== kind) continue;
          const t = dict.zhByHash(line.hash) ?? line.text;
          if (!seen.includes(t)) seen.push(t);
        }
        if (seen.length) mission[key] = seen;
      }
    }
    ch.missions.push(mission);
  }
  return { chapters: [...chapters.values()] };
}

export interface RawRegion {
  key: string;
  title: string;
  x: number;
  y: number;
  minZoom: number;
  maxZoom?: number | null;
  importance?: "major" | "regional" | null;
}

export function buildRegions(markers: RawRegion[], dict: TextDict): RegionsData {
  return {
    regions: markers.map((m) => {
      const e: RegionsData["regions"][number] = {
        en: m.title,
        zh: dict.zhByHash(m.key) ?? m.title,
        x: r1(m.x),
        y: r1(m.y),
        z0: Math.max(1, m.minZoom - 7),
      };
      if (m.maxZoom != null) e.z1 = Math.max(1, m.maxZoom - 7);
      if (m.importance) e.lv = m.importance;
      return e;
    }),
  };
}
