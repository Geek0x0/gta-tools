import type { Animal, AnimalsData } from "../../src/data/types.ts";
import type { TextDict } from "./text.ts";

export interface RawAnimal {
  id: string;
  name: string;
  description: string;
  filter: string;
  labels?: { name?: string; description?: string } | null;
  counters?: { label: string; content?: string }[] | null;
}

export function buildAnimals(rows: RawAnimal[], dict: TextDict): AnimalsData {
  const animals = rows.map((r): Animal => {
    const labels = r.labels || {};
    const a: Animal = {
      id: r.id,
      en: r.name,
      zh: dict.zhByLabel(labels.name) || r.name,
      desc: dict.zhByLabel(labels.description) || r.description,
      g: r.filter,
    };
    const hab: string[] = [];
    let prev: string | null = null;
    for (const c of r.counters || []) {
      if (!("content" in c)) {
        prev = null;
        continue;
      }
      const label: string | null = c.label === "\u200b" ? prev : c.label;
      prev = label;
      const v = dict.enToZh(c.content) || c.content!;
      if (label === "Class") a.cls = v;
      else if (label === "Recommended Weapon") a.weapon = v;
      else if (label === "Key Habitats" || label === "Habitat") hab.push(v);
      else if (label === "Fish Size") a.size = v;
    }
    if (hab.length) a.hab = hab;
    return a;
  });
  return { animals };
}
