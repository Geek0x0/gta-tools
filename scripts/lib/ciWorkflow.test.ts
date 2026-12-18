import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ci = readFileSync(resolve(root, ".github/workflows/ci.yml"), "utf8");
const refresh = readFileSync(resolve(root, ".github/workflows/data-refresh.yml"), "utf8");
const dataPipelineDoc = readFileSync(resolve(root, "docs/data-pipeline.md"), "utf8");
const deployRunbook = readFileSync(resolve(root, "docs/deploy-runbook.md"), "utf8");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as {
  scripts?: Record<string, string>;
  engines?: Record<string, string>;
  packageManager?: string;
};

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
    expect(ci).not.toContain("find public/img public/tiles-aerial -name .source -delete");
    expect(ci).not.toContain("Remove source markers from public assets");
    expect(ci).not.toMatch(/\.source/);
    expect(ci).toContain("npm run assets:verify -- --require-dist");
  });

  it("main deploy guards and orders restore, build, verify, deploy", () => {
    for (const needle of [
      "Restore generated assets",
      "Verify static assets",
      "Deploy to Cloudflare Workers",
    ]) {
      expect(step(ci, needle)).toContain(MAIN_ONLY);
    }
    expectOrder(ci, [
      "actions/cache/restore@v4",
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

  it("main deploy runs smoke after deploy and rolls back on failure", () => {
    const smokeStep = step(ci, "id: smoke");
    expect(smokeStep).toContain(MAIN_ONLY);
    expect(smokeStep).toContain("npm run smoke");
    expect(smokeStep).toContain("SMOKE_BASE_URL: https://gta-tools.kody-shi.workers.dev");

    const rollbackStep = step(ci, "npx wrangler rollback --yes");
    expect(rollbackStep).toContain("if: steps.smoke.outcome == 'failure'");
    expect(rollbackStep).toContain("CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}");
    expect(rollbackStep).toContain("CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}");

    expectOrder(ci, [
      "npx wrangler deploy",
      "id: smoke",
      "npm run smoke",
      "npx wrangler rollback --yes",
    ]);
  });

  it("declares runtime metadata and smoke script", () => {
    expect(pkg.scripts?.smoke).toBe("node scripts/smoke.ts");
    expect(pkg.engines?.node).toBe(">=24 <25");
    expect(pkg.packageManager).toBe("npm@11.21.3");
  });

  it("documents deploy runbook steps", () => {
    expect(deployRunbook).toContain("gh workflow run data-refresh.yml --ref main");
    expect(deployRunbook).toContain("npm run smoke");
    expect(deployRunbook).toContain("npx wrangler rollback --yes");
    expect(deployRunbook).toContain("https://gta-tools.kody-shi.workers.dev");
  });
});
