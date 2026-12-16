import type { Equipment, Vehicle, VehiclesData, Weapon, WeaponsData } from "../../src/data/types.ts";
import { r1 } from "./places.ts";
import type { TextDict } from "./text.ts";

interface Labels {
  name?: string;
  description?: string;
}

export interface RawVehicle {
  id: string;
  name: string;
  description: string;
  group: string;
  class: string;
  labels?: Labels | null;
  ratings?: Record<string, number> | null;
}

export interface RawWeapon {
  id: string;
  name: string;
  description: string;
  filter: string;
  labels?: Labels | null;
  ratings?: Record<string, number> | null;
}

export interface RawEquipment {
  id: string;
  name: string;
  description: string;
  labels?: Labels | null;
}

export function ratings(r: { ratings?: Record<string, number> | null }, keys: string[]): number[] | null {
  const rt = r.ratings;
  if (!rt || Object.keys(rt).length === 0) return null;
  return keys.map((k) => {
    if (!Object.hasOwn(rt, k)) throw new Error(`missing rating ${k}`);
    return r1(rt[k]);
  });
}

export function buildVehicles(
  rows: RawVehicle[],
  spec: { classZh: Record<string, string>; ratingKeys: string[] },
  dict: TextDict,
): VehiclesData {
  const classes: Record<string, string> = {};
  const vehicles = rows.map((r): Vehicle => {
    const labels = r.labels || {};
    if (!Object.hasOwn(classes, r.class)) {
      classes[r.class] = dict.enToZh(r.class) || spec.classZh[r.class] || r.class;
    }
    return {
      id: r.id,
      en: r.name,
      zh: dict.zhByLabel(labels.name) || r.name,
      desc: dict.zhByLabel(labels.description) || r.description,
      g: r.group,
      c: r.class,
      r: ratings(r, spec.ratingKeys),
    };
  });
  return { classes, vehicles };
}

export function buildWeapons(
  weaponRows: RawWeapon[],
  equipmentRows: RawEquipment[],
  spec: { ratingKeys: string[] },
  dict: TextDict,
): WeaponsData {
  const weapons = weaponRows.map((r): Weapon => {
    const labels = r.labels || {};
    return {
      id: r.id,
      en: r.name,
      zh: dict.zhByLabel(labels.name) || r.name,
      desc: dict.zhByLabel(labels.description) || r.description,
      g: r.filter,
      r: ratings(r, spec.ratingKeys),
    };
  });
  const equipment = equipmentRows.map((r): Equipment => {
    const labels = r.labels || {};
    return {
      id: r.id,
      en: r.name,
      zh: dict.zhByLabel(labels.name) || r.name,
      desc: dict.zhByLabel(labels.description) || r.description,
    };
  });
  return { weapons, equipment };
}
