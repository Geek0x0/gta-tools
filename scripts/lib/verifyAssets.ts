import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  findSourceMarkers,
  validateAssetManifest,
  validateAssetReferences,
} from "./assetManifest.ts";
import type { AssetManifest } from "./assetManifest.ts";
import { BUILD_ASSETS_DIR } from "./buildOutput.ts";

type ClothingImages = Record<string, Record<string, string | Record<string, string>>>;

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function isEnoent(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "ENOENT"
  );
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch (err) {
    if (isEnoent(err)) return false;
    throw err;
  }
}

function isManifestShape(value: unknown): value is AssetManifest {
  if (typeof value !== "object" || value === null) return false;
  const manifest = value as Record<string, unknown>;
  return (
    typeof manifest.version === "number" &&
    typeof manifest.snapshot === "string" &&
    typeof manifest.data === "object" &&
    manifest.data !== null &&
    !Array.isArray(manifest.data) &&
    typeof manifest.images === "object" &&
    manifest.images !== null &&
    !Array.isArray(manifest.images) &&
    typeof manifest.tiles === "object" &&
    manifest.tiles !== null &&
    !Array.isArray(manifest.tiles)
  );
}

function isClothingImages(value: unknown): value is ClothingImages {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function verifyAssets(
  root: string,
  options: { requireDist?: boolean } = {},
): Promise<string[]> {
  const errors: string[] = [];
  const manifestRel = "scripts/spec/asset-manifest.json";
  let manifest: AssetManifest;
  try {
    const parsed = JSON.parse(await readFile(join(root, manifestRel), "utf8")) as unknown;
    if (!isManifestShape(parsed)) {
      return [`${manifestRel}: invalid manifest`];
    }
    manifest = parsed;
  } catch (err) {
    return [`${manifestRel}: ${errorMessage(err)}`];
  }

  const clothingImagesRel = "scripts/spec/clothing-images.json";
  let clothingImages: ClothingImages;
  try {
    const parsed = JSON.parse(await readFile(join(root, clothingImagesRel), "utf8")) as unknown;
    if (!isClothingImages(parsed)) {
      return [`${clothingImagesRel}: invalid clothing images spec`];
    }
    clothingImages = parsed;
  } catch (err) {
    return [`${clothingImagesRel}: ${errorMessage(err)}`];
  }

  const publicRoot = join(root, "public");
  errors.push(...(await validateAssetManifest(publicRoot, manifest)));
  errors.push(...(await validateAssetReferences(publicRoot, clothingImages)));

  const distRoot = join(root, BUILD_ASSETS_DIR);
  if (!(await pathExists(distRoot))) {
    if (options.requireDist) errors.push(`${BUILD_ASSETS_DIR} is missing`);
    return errors;
  }

  errors.push(...(await validateAssetManifest(distRoot, manifest)));
  errors.push(...(await validateAssetReferences(distRoot, clothingImages)));
  for (const marker of await findSourceMarkers(distRoot)) {
    errors.push(`${BUILD_ASSETS_DIR}/${marker} contains .source marker`);
  }
  return errors;
}
