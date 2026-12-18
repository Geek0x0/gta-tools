import { mkdtemp, mkdir, readFile, copyFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { writeBenchmarkReport } from "./benchmarkReport.ts";

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("writeBenchmarkReport", () => {
  it("writes report and reports mismatched snapshots", async () => {
    const root = await mkdtemp(join(tmpdir(), "benchmark-report-"));
    dirs.push(root);
    await mkdir(join(root, "scripts/spec"), { recursive: true });
    await mkdir(join(root, "public/data"), { recursive: true });
    await copyFile(new URL("../spec/competitor-benchmarks.json", import.meta.url), join(root, "scripts/spec/competitor-benchmarks.json"));
    const repoRoot = new URL("../../", import.meta.url);
    const places = JSON.parse(await readFile(new URL("public/data/places.json", repoRoot), "utf8"));
    const progress = JSON.parse(await readFile(new URL("public/data/progress-index.json", repoRoot), "utf8"));
    places.snapshot = "places-snapshot"; progress.snapshot = "progress-snapshot";
    await writeFile(join(root, "public/data/places.json"), JSON.stringify(places));
    await writeFile(join(root, "public/data/progress-index.json"), JSON.stringify(progress));
    const result = writeBenchmarkReport(root);
    expect(result.path).toBe("docs/reports/competitor-gap-2026-12-17.md");
    expect(result.warning).toContain("places-snapshot");
    expect(result.warning).toContain("progress-snapshot");
    expect(result.placesSnapshot).toBe("places-snapshot");
    expect(result.progressSnapshot).toBe("progress-snapshot");
    expect(result.collectedAt).toBe("2026-12-17");
    expect(await readFile(join(root, result.path), "utf8")).toContain("places snapshot places-snapshot");
  });
});
