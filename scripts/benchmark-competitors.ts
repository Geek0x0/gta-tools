import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildBenchmarkRows,
  readBenchmarkSpec,
  renderBenchmarkReport,
  summarizePlaces,
} from "./lib/benchmark.ts";
import type { PlacesData, ProgressIndexData } from "../src/data/types.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const specPath = join(root, "scripts/spec/competitor-benchmarks.json");
const placesPath = join(root, "public/data/places.json");
const progressPath = join(root, "public/data/progress-index.json");
const reportPath = join(root, "docs/reports/competitor-gap-2026-12-17.md");

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

function main(): void {
  const spec = readBenchmarkSpec(specPath);
  const places = readJson(placesPath) as PlacesData;
  const progress = readJson(progressPath) as ProgressIndexData;

  if (places.snapshot !== progress.snapshot) {
    console.error(
      `benchmark-competitors: places snapshot ${places.snapshot} != progress snapshot ${progress.snapshot}`,
    );
  }

  const counts = summarizePlaces(places, progress);
  const rows = buildBenchmarkRows(spec, counts);
  const report = renderBenchmarkReport(spec, rows, {
    placesSnapshot: places.snapshot,
    progressSnapshot: progress.snapshot,
  });

  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, report);

  console.log(
    `wrote docs/reports/competitor-gap-2026-12-17.md (places ${places.snapshot}, progress ${progress.snapshot}, collected ${spec.collectedAt})`,
  );
}

main();
