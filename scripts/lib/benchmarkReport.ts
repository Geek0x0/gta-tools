import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { PlacesData, ProgressIndexData } from "../../src/data/types.ts";
import {
  buildBenchmarkRows,
  readBenchmarkSpec,
  renderBenchmarkReport,
  snapshotWarning,
  summarizePlaces,
} from "./benchmark.ts";

export function writeBenchmarkReport(root: string): {
  path: string;
  warning?: string;
  placesSnapshot: string;
  progressSnapshot: string;
  collectedAt: string;
} {
  const specPath = join(root, "scripts/spec/competitor-benchmarks.json");
  const path = "docs/reports/competitor-gap-2026-12-17.md";
  const spec = readBenchmarkSpec(specPath);
  const readJson = (file: string): unknown => {
    try {
      return JSON.parse(readFileSync(file, "utf8")) as unknown;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`${file}: ${detail}`, { cause: error });
    }
  };
  const places = readJson(join(root, "public/data/places.json")) as PlacesData;
  const progress = readJson(join(root, "public/data/progress-index.json")) as ProgressIndexData;
  const warning = snapshotWarning(places.snapshot, progress.snapshot) ?? undefined;
  const report = renderBenchmarkReport(
    spec,
    buildBenchmarkRows(spec, summarizePlaces(places, progress)),
    { placesSnapshot: places.snapshot, progressSnapshot: progress.snapshot },
  );
  const reportPath = join(root, path);
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, report);

  return {
    path,
    ...(warning ? { warning } : {}),
    placesSnapshot: places.snapshot,
    progressSnapshot: progress.snapshot,
    collectedAt: spec.collectedAt,
  };
}
