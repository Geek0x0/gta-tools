import type { Cheat, CheatsData } from "../../src/data/types.ts";
import type { TextDict } from "./text.ts";

export interface RawCheat {
  id: string;
  name: string;
  category: string;
  effect: string;
  unlock_condition: string;
  activation: { dpad: string[] };
  labels?: { name?: string; description?: string } | null;
}

export function buildCheats(rows: RawCheat[], dict: TextDict): CheatsData {
  const cheats = rows.map((r): Cheat => {
    const labels = r.labels || {};
    const zd = dict.zhByLabel(labels.description);
    const effect = zd ? zd.split("如需激活")[0].trim() : r.effect;
    return {
      id: r.id,
      cat: r.category,
      en: r.name,
      zh: dict.zhByLabel(labels.name) || r.name,
      effect: effect || r.effect,
      dpad: r.activation.dpad,
      unlock: r.unlock_condition,
    };
  });
  return { cheats };
}
