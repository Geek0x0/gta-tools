import type { Vehicle, VehicleCategory } from "../data/types.ts";
import { vehicleTitle } from "./vehicleCatalog.ts";

export type VehicleGuideGroupId = VehicleCategory | "other";

const KNOWN_GROUP_IDS: readonly VehicleCategory[] = [
  "street",
  "rare",
  "limited",
  "gang",
  "easter_egg",
];

export const VEHICLE_GUIDE_GROUPS: readonly { id: VehicleGuideGroupId; label: string }[] = [
  { id: "street", label: "街头" },
  { id: "rare", label: "稀有" },
  { id: "limited", label: "限定" },
  { id: "gang", label: "帮派" },
  { id: "easter_egg", label: "彩蛋" },
  { id: "other", label: "其他" },
];

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function findTipText(vehicle: Vehicle): string {
  const tip = vehicle.findTip;
  if (!tip) return "";
  const parts = [tip.title, ...(tip.steps ?? [])]
    .map(trimmed)
    .filter((part) => part.length > 0);
  return parts.join("；");
}

export function vehicleGuideGroup(vehicle: Vehicle): VehicleGuideGroupId {
  const cat = vehicle.cat as string;
  return (KNOWN_GROUP_IDS as readonly string[]).includes(cat)
    ? (cat as VehicleCategory)
    : "other";
}

/** Spec name for {@link vehicleGuideGroup}. */
export const guideGroupId = vehicleGuideGroup;

export function vehicleGuideText(vehicle: Vehicle): {
  primary: string;
  secondary: string | null;
} {
  const loc = trimmed(vehicle.loc_zh);
  const primary =
    trimmed(vehicle.rec) ||
    trimmed(vehicle.egg) ||
    trimmed(vehicle.unlock) ||
    loc ||
    findTipText(vehicle) ||
    "暂无获取说明";
  return { primary, secondary: loc && loc !== primary ? loc : null };
}

function searchFields(vehicle: Vehicle): string[] {
  const fields: unknown[] = [
    vehicleTitle(vehicle),
    vehicle.en,
    vehicle.zh,
    vehicle.modelZh,
    vehicle.base,
    ...(vehicle.aliases ?? []),
    ...(vehicle.realModel?.aliases ?? []),
    vehicle.rec,
    vehicle.egg,
    vehicle.unlock,
    vehicle.loc_zh,
    findTipText(vehicle),
  ];
  return fields.filter((field): field is string => typeof field === "string" && field.length > 0);
}

export function matchesVehicleQuery(vehicle: Vehicle, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return searchFields(vehicle).some((field) => field.toLowerCase().includes(needle));
}

export function groupVehicles(
  vehicles: Vehicle[],
): { id: VehicleGuideGroupId; label: string; vehicles: Vehicle[] }[] {
  return VEHICLE_GUIDE_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    vehicles: vehicles.filter((vehicle) => vehicleGuideGroup(vehicle) === group.id),
  })).filter((group) => group.vehicles.length > 0);
}

export function filterGuideVehicles(
  vehicles: Vehicle[],
  group: "all" | VehicleGuideGroupId,
  query: string,
): Vehicle[] {
  return vehicles.filter(
    (vehicle) =>
      (group === "all" || vehicleGuideGroup(vehicle) === group) &&
      matchesVehicleQuery(vehicle, query),
  );
}
