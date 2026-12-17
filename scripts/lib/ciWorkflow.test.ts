import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ci = readFileSync(resolve(root, ".github/workflows/ci.yml"), "utf8");
const refresh = readFileSync(resolve(root, ".github/workflows/data-refresh.yml"), "utf8");
const dataPipelineDoc = readFileSync(resolve(root, "docs/data-pipeline.md"), "utf8");

const MAIN_ONLY = "if: github.event_name == 'push' && github.ref == 'refs/heads/main'";

function step(workflow: string, needle: string): string {
  const found = workflow.split(/\n      - /).find((candidate) => candidate.includes(needle));
  if (!found) throw new Error(`missing workflow step containing: ${needle}`);
  return found;
}

function expectOrder(workflow: string, needles: string[]): void {
  let previous = -1;
  for (const needle of needles) {
    const index = workflow.indexOf(needle);
    expect(index, `missing: ${needle}`).toBeGreaterThan(-1);
    expect(index, `expected ${needle} after previous step`).toBeGreaterThan(previous);
    previous = index;
  }
}

describe("CI workflows", () => {
  it("main deploy uses committed data and manifest-keyed asset cache", () => {
    expect(ci).not.toMatch(/npm run data/);
    expect(ci).not.toMatch(/git checkout -- public\/data/);
    expect(ci).toContain("actions/cache/restore@v4");
    expect(ci).toContain("fail-on-cache-miss: true");
    expect(ci).toContain("hashFiles('scripts/spec/asset-manifest.json')");
    expect(ci).toContain("find public/img public/tiles-aerial -name .source -delete");
    expect(ci).toContain("npm run assets:verify -- --require-dist");
  });

  it("main deploy guards and orders restore, cleanup, build, verify, deploy", () => {
    for (const needle of [
      "Restore generated assets",
      "Remove source markers from public assets",
      "Verify static assets",
      "Deploy to Cloudflare Workers",
    ]) {
      expect(step(ci, needle)).toContain(MAIN_ONLY);
    }
    expectOrder(ci, [
      "actions/cache/restore@v4",
      "find public/img public/tiles-aerial -name .source -delete",
      "npm run build",
      "npm run assets:verify -- --require-dist",
      "npx wrangler deploy",
    ]);
  });

  it("refresh workflow is manual/scheduled and seeds artifact/cache", () => {
    expect(refresh).toContain("workflow_dispatch:");
    expect(refresh).toContain("schedule:");
    expect(refresh).toContain("npm run data");
    expect(refresh).toContain("npm run assets:verify");
    expect(refresh).toContain("actions/upload-artifact@v4");
    expect(refresh).toContain("actions/cache/save@v4");
    expect(refresh).toContain("git diff --quiet -- public/data scripts/spec/asset-manifest.json");
  });

  it("refresh workflow orders validation, generation, verify, artifact, cache, drift check", () => {
    expectOrder(refresh, [
      "npm test",
      "npm run data",
      "npm run assets:verify",
      "actions/upload-artifact@v4",
      "actions/cache/save@v4",
      "git diff --quiet -- public/data scripts/spec/asset-manifest.json",
    ]);
    expect(step(refresh, "actions/cache/save@v4")).toContain(
      "if: github.ref == 'refs/heads/main'",
    );
    expect(step(refresh, "actions/cache/save@v4")).toContain("continue-on-error: true");
    expect(refresh).not.toMatch(/^\s+(push|pull_request):/m);
  });

  it("documents cache seeding and links it from ci.yml", () => {
    expect(ci).toContain("docs/data-pipeline.md");
    expect(dataPipelineDoc).toContain("Data Refresh");
    expect(dataPipelineDoc).toContain("gh workflow run data-refresh.yml --ref main");
    expect(dataPipelineDoc).toMatch(/seed/i);
    expect(dataPipelineDoc).toContain("cache");
  });
});
