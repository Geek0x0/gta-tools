import type {
  AnimalsData,
  CatalogData,
  CheatsData,
  PlacesData,
  SearchDoc,
  SearchIndexData,
  VehiclesData,
  WeaponsData,
} from "../../src/data/types.ts";
import { vehicleTitle } from "../../src/lib/vehicleCatalog.ts";

export interface SearchIndexInput {
  places: PlacesData;
  catalog: CatalogData;
  vehicles: VehiclesData;
  weapons: WeaponsData;
  animals: AnimalsData;
  cheats: CheatsData;
}

function displayName(zh: string | undefined, en: string | undefined): string {
  return zh || en || "";
}

function englishName(name: string, en: string | undefined): string {
  return en && en !== name ? en : "";
}

/** Extra searchable names, deduped and without the main display fields. */
function aliasList(values: (string | undefined)[] | undefined, ...exclude: string[]): string {
  const out: string[] = [];
  for (const value of values ?? []) {
    if (!value || exclude.includes(value) || out.includes(value)) continue;
    out.push(value);
  }
  return out.join("\n");
}

function isWatch(item: CatalogData["clothing"][number]): boolean {
  return item.sec === "accessories" && item.sub === "watches";
}

export function buildSearchIndex(input: SearchIndexInput): SearchIndexData {
  const { places, catalog, vehicles, weapons, animals, cheats } = input;
  const docs: SearchDoc[] = [];
  const routes = new Set<string>();
  const push = (doc: SearchDoc): void => {
    const route = doc[4];
    if (routes.has(route)) throw new Error(`search-index: duplicate route ${route}`);
    routes.add(route);
    docs.push(doc);
  };

  const hidden = new Set<string>();
  for (const group of places.groups) {
    for (const category of group.categories) {
      if (category.hidden) hidden.add(category.id);
    }
  }
  const categoryById = new Map<string, (typeof places.groups)[number]["categories"][number]>();
  for (const group of places.groups) {
    for (const category of group.categories) categoryById.set(category.id, category);
  }

  for (const group of places.groups) {
    for (const category of group.categories) {
      if (category.hidden) continue;
      const name = displayName(category.zh, category.en);
      const en = englishName(name, category.en);
      push([
        "c",
        name,
        en,
        displayName(group.zh, group.en),
        `/map?cat=${encodeURIComponent(category.id)}`,
        aliasList([group.en], name, en),
      ]);
    }
  }

  for (const point of places.points) {
    if (hidden.has(point.c)) continue;
    const category = categoryById.get(point.c);
    const name = displayName(point.n, point.e);
    const en = englishName(name, point.e);
    push([
      "p",
      name,
      en,
      displayName(category?.zh, category?.en),
      `/map?place=${encodeURIComponent(point.k)}`,
      aliasList([category?.en], name, en),
    ]);
  }

  for (const item of catalog.clothing) {
    const name = displayName(item.zh, item.en);
    const en = englishName(name, item.en);
    const watch = isWatch(item);
    push([
      "l",
      name,
      en,
      watch ? "手表" : "服饰",
      `${watch ? "/catalog/watches" : "/catalog/clothing"}?item=${encodeURIComponent(item.id)}`,
      aliasList(item.v.flatMap((variant) => [variant.zh, variant.en]), name, en),
    ]);
  }

  for (const item of catalog.barber) {
    const name = displayName(item.zh, item.en);
    push(["b", name, englishName(name, item.en), "理发", `/catalog/barber?item=${encodeURIComponent(item.id)}`, ""]);
  }

  for (const item of catalog.tattoos) {
    const name = displayName(item.zh, item.en);
    push(["t", name, englishName(name, item.en), "纹身", `/catalog/tattoos?item=${encodeURIComponent(item.id)}`, ""]);
  }

  for (const vehicle of vehicles.vehicles) {
    const name = vehicleTitle(vehicle);
    const en = englishName(name, vehicle.en);
    push([
      "v",
      name,
      en,
      "载具",
      `/catalog/vehicles?item=${encodeURIComponent(vehicle.id)}`,
      aliasList(
        [
          ...(vehicle.aliases ?? []),
          vehicle.realModel?.name,
          vehicle.realModel?.zh,
          ...(vehicle.realModel?.aliases ?? []),
        ],
        name,
        en,
      ),
    ]);
  }

  for (const weapon of weapons.weapons) {
    const name = displayName(weapon.zh, weapon.en);
    push(["w", name, englishName(name, weapon.en), "武器", `/catalog/weapons?item=${encodeURIComponent(weapon.id)}`, ""]);
  }

  for (const animal of animals.animals) {
    const name = displayName(animal.zh, animal.en);
    push(["a", name, englishName(name, animal.en), "动物", `/catalog/animals?item=${encodeURIComponent(animal.id)}`, ""]);
  }

  for (const cheat of cheats.cheats) {
    const name = displayName(cheat.zh, cheat.en);
    push([
      "x",
      name,
      englishName(name, cheat.en),
      "作弊码",
      `/guide/cheats#cheat-${encodeURIComponent(cheat.id)}`,
      "",
    ]);
  }

  return { version: 1, snapshot: places.snapshot, docs };
}
