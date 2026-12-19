import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AnimalsData, CatalogData, CheatsData, PlacesData, VehiclesData, WeaponsData } from "../../src/data/types.ts";
import type { AssetManifest } from "./assetManifest.ts";
import { serializeAssetManifest } from "./assetManifest.ts";
import { buildSearchIndex } from "./searchIndex.ts";

export async function writeSearchIndex(root: string): Promise<{ docs: number }> {
  const read = async <T>(name: string): Promise<T> =>
    JSON.parse(await readFile(join(root, "public/data", `${name}.json`), "utf8")) as T;
  const index = buildSearchIndex({
    places: await read<PlacesData>("places"),
    catalog: await read<CatalogData>("catalog"),
    vehicles: await read<VehiclesData>("vehicles"),
    weapons: await read<WeaponsData>("weapons"),
    animals: await read<AnimalsData>("animals"),
    cheats: await read<CheatsData>("cheats"),
  });
  const body = JSON.stringify(index);
  await writeFile(join(root, "public/data/search-index.json"), body);
  const manifestPath = join(root, "scripts/spec/asset-manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as AssetManifest;
  manifest.data["search-index.json"] = createHash("sha256").update(body).digest("hex");
  await writeFile(manifestPath, serializeAssetManifest(manifest));
  return { docs: index.docs.length };
}
