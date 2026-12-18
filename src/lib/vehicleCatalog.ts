import type { CollectionType, Vehicle } from "../data/types.ts";

const COLLECTION_TYPES: CollectionType[] = ["all", "rare", "limited", "easter_egg", "gang", "street"];

const COLLECTION_LABELS: Record<CollectionType, string> = {
  all: "全部",
  rare: "稀有",
  limited: "限定",
  easter_egg: "彩蛋",
  gang: "帮派据点",
  street: "普通车",
};

const SPECIAL_TITLES: Record<string, string> = {
  "preziosa-cheetah": "限定版猎豹",
  "1010-cheetah": "1010 猎豹",
  "gold-rope-infernus": "金纹炼狱魔",
  "beach-candy-bobcat": "糖果雄猫 XL",
  "class-act-comet": "复古陆上彗星",
};

export function normalizeSearchText(value: string): string {
  return String(value || "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "");
}

export function modelKey(value: string): string {
  return normalizeSearchText(value).replace(/[^a-z0-9]/g, "");
}

export function isBase(vehicle: Vehicle): boolean {
  return vehicle.cat === "street" || vehicle.alsoBase === true;
}

export function matchesCollectionType(vehicle: Vehicle, kind: CollectionType): boolean {
  return kind === "all" || (kind === "street" ? isBase(vehicle) : vehicle.cat === kind);
}

export function collectionCounts(vehicles: Vehicle[]): Record<CollectionType, number> {
  const counts: Record<CollectionType, number> = {
    all: 0,
    rare: 0,
    limited: 0,
    easter_egg: 0,
    gang: 0,
    street: 0,
  };
  for (const vehicle of vehicles) {
    for (const kind of COLLECTION_TYPES) {
      if (matchesCollectionType(vehicle, kind)) counts[kind]++;
    }
  }
  return counts;
}

export function vehicleTitle(vehicle: Vehicle): string {
  return SPECIAL_TITLES[vehicle.id] || vehicle.zh;
}

export function cardTags(vehicle: Vehicle, selectedType?: string): string[] {
  const types = vehicle.types ?? [];
  const visibleTypes =
    selectedType && selectedType !== "all" && types.includes(selectedType)
      ? [selectedType]
      : types.slice(0, 2);
  const tags = visibleTypes.slice();
  if (isBase(vehicle) && !tags.includes(COLLECTION_LABELS.street)) {
    tags.push(COLLECTION_LABELS.street);
  }
  return tags;
}

export function detailTags(vehicle: Vehicle): string[] {
  const tags = [...(vehicle.types ?? [])];
  if (vehicle.style) tags.push(vehicle.style);
  tags.push(COLLECTION_LABELS[vehicle.cat]);
  if (isBase(vehicle) && !tags.includes(COLLECTION_LABELS.street)) {
    tags.push(COLLECTION_LABELS.street);
  }
  return tags;
}

function compactName(value: string): string {
  return normalizeSearchText(value)
    .replace(/(?:19|20)(\d{2})(?:年款|年式|款|年)/g, "$1")
    .replace(/(\d{2})(?:年款|年式|款|年)/g, "$1")
    .replace(/[\s'’‘.·・_()\-/–—]+/g, "");
}

function searchNames(vehicle: Vehicle): string[] {
  const names: string[] = [];
  const add = (value: unknown) => {
    if (typeof value === "string" && value) names.push(value);
  };
  add(vehicleTitle(vehicle));
  add(vehicle.en);
  add(vehicle.zh);
  add(vehicle.modelZh);
  add(vehicle.base);
  for (const alias of vehicle.aliases ?? []) add(alias);
  if (vehicle.realModel) {
    add(vehicle.realModel.name);
    add(vehicle.realModel.zh);
    for (const alias of vehicle.realModel.aliases ?? []) add(alias);
  }
  return names;
}

function entryKeys(vehicle: Vehicle): string[] {
  return [...new Set(searchNames(vehicle).map(compactName).filter(Boolean))];
}

function collectionSearchLabel(vehicle: Vehicle): string {
  const label = COLLECTION_LABELS[vehicle.cat];
  if (isBase(vehicle) && label !== COLLECTION_LABELS.street) {
    return `${label} ${COLLECTION_LABELS.street}`;
  }
  return label;
}

function searchHaystack(vehicle: Vehicle): string {
  const fields: unknown[] = [
    ...searchNames(vehicle),
    ...(vehicle.types ?? []),
    vehicle.style,
    vehicle.loc_zh,
    vehicle.region,
    vehicle.region_zh,
    vehicle.area,
    vehicle.area_zh,
    vehicle.unlock,
    vehicle.rec,
    vehicle.egg,
    vehicle.findTip?.title,
    ...(vehicle.findTip?.steps ?? []),
    vehicle.findTip?.url,
    vehicle.findTip?.mapUrl,
    vehicle.source,
    collectionSearchLabel(vehicle),
  ];
  return normalizeSearchText(
    fields.filter((field): field is string => typeof field === "string" && field.length > 0).join(" "),
  );
}

function compareCatalogCars(a: Vehicle, b: Vehicle): number {
  const rankA = a.catalogRank == null ? Number.MAX_SAFE_INTEGER : a.catalogRank;
  const rankB = b.catalogRank == null ? Number.MAX_SAFE_INTEGER : b.catalogRank;
  return rankA - rankB || a.id.localeCompare(b.id);
}

export function searchVehicles(vehicles: Vehicle[], query: string): Vehicle[] {
  const normalizedQuery = normalizeSearchText(query).trim();
  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  const compactQuery = compactName(normalizedQuery);
  const entries = new Map<Vehicle, { keys: string[]; text: string }>();
  const entryFor = (vehicle: Vehicle) => {
    let entry = entries.get(vehicle);
    if (!entry) {
      entry = { keys: entryKeys(vehicle), text: searchHaystack(vehicle) };
      entries.set(vehicle, entry);
    }
    return entry;
  };

  const matched = vehicles.filter((vehicle) => {
    if (terms.length === 0) return true;
    const entry = entryFor(vehicle);
    return terms.every((term) => {
      if (entry.text.includes(term)) return true;
      const compactTerm = compactName(term);
      return !!compactTerm && entry.keys.some((key) => key.includes(compactTerm));
    });
  });

  if (terms.length === 0) {
    return matched.sort(compareCatalogCars);
  }

  const priority = new Map<Vehicle, number>();
  for (const vehicle of matched) {
    const entry = entryFor(vehicle);
    const exact =
      entry.keys.includes(compactQuery) ||
      normalizeSearchText(vehicle.en).endsWith(" " + normalizedQuery);
    let score = 0;
    if (exact) score = isBase(vehicle) ? 3 : 2;
    else if (compactQuery && entry.keys.some((key) => key.includes(compactQuery))) score = 1;
    priority.set(vehicle, score);
  }

  return matched.sort(
    (a, b) =>
      (priority.get(b) ?? 0) - (priority.get(a) ?? 0) ||
      compareCatalogCars(a, b),
  );
}

export function filterCatalog(vehicles: Vehicle[], type: string, query: string): Vehicle[] {
  const byType =
    type === "all"
      ? vehicles
      : vehicles.filter((vehicle) => (vehicle.types ?? []).includes(type));
  return searchVehicles(byType, query);
}

export function groupVariants(
  list: Vehicle[],
  allVehicles: Vehicle[],
  query: string,
): { rows: Vehicle[]; families: Map<string, Vehicle[]> } {
  const baseModels = new Map<string, Vehicle>();
  for (const vehicle of allVehicles) {
    if (isBase(vehicle)) baseModels.set(modelKey(vehicle.en), vehicle);
  }

  const families = new Map<string, Vehicle[]>();
  const baseById = new Map<string, Vehicle>();
  const matched = new Set(list.map((vehicle) => vehicle.id));
  const searching = query.trim().length > 0;

  for (const vehicle of list) {
    const base =
      (vehicle.base ? baseModels.get(modelKey(vehicle.base)) : undefined) || vehicle;
    baseById.set(base.id, base);
    if (!families.has(base.id)) families.set(base.id, []);
    if (vehicle.id !== base.id) families.get(base.id)!.push(vehicle);
  }

  const rows: Vehicle[] = [];
  for (const [id, variants] of families) {
    if (!matched.has(id) && searching && variants.length === 1) {
      rows.push(...variants);
      families.delete(id);
    } else {
      const base = baseById.get(id) ?? variants[0];
      if (base) rows.push(base);
      if (variants.length === 0) families.delete(id);
    }
  }

  return { rows, families };
}
