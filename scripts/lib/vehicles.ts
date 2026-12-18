import type { Equipment, Weapon, WeaponsData, WeaponAcquisitionOverlay } from "../../src/data/types.ts";
import { r1 } from "./places.ts";
import type { TextDict } from "./text.ts";
import { validateWeaponAcquisitionCoverage } from "./weaponAcquisition.ts";

interface Labels {
  name?: string;
  description?: string;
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

export function buildWeapons(
  weaponRows: RawWeapon[],
  equipmentRows: RawEquipment[],
  spec: { ratingKeys: string[] },
  dict: TextDict,
  acquisition: WeaponAcquisitionOverlay,
): WeaponsData {
  validateWeaponAcquisitionCoverage(acquisition, weaponRows.map((r) => r.id));
  const weapons = weaponRows.map((r): Weapon => {
    const labels = r.labels || {};
    return {
      id: r.id,
      en: r.name,
      zh: dict.zhByLabel(labels.name) || r.name,
      desc: dict.zhByLabel(labels.description) || r.description,
      g: r.filter,
      r: ratings(r, spec.ratingKeys),
      acq: acquisition.weapons[r.id],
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
