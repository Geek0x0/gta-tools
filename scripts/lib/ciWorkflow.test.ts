import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ci = readFileSync(resolve(root, ".github/workflows/ci.yml"), "utf8");
const refresh = readFileSync(resolve(root, ".github/workflows/data-refresh.yml"), "utf8");
const dependabotPath = resolve(root, ".github/dependabot.yml");
const dependabot = existsSync(dependabotPath) ? readFileSync(dependabotPath, "utf8") : "";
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
  it("main deploy self-heals asset cache and verifies generated data", () => {
    expect(ci).toMatch(/actions\/cache\/restore@[0-9a-f]{40}/);
    expect(ci).toContain("id: assets-cache");
    expect(ci).toContain("fail-on-cache-miss: false");
    expect(ci).toContain("hashFiles('scripts/spec/asset-manifest.json')");
    expect(ci).toContain("steps.assets-cache.outputs.cache-hit != 'true'");
    expect(ci).toContain("npm run data");
    expect(ci).toContain("git diff --exit-code -- public/data scripts/spec/asset-manifest.json");
    expect(ci).toMatch(/actions\/cache\/save@[0-9a-f]{40}/);
    expect(ci).not.toContain("find public/img public/tiles-aerial -name .source -delete");
    expect(ci).not.toContain("Remove source markers from public assets");
    expect(ci).not.toMatch(/\.source/);
    expect(ci).toContain("npm run assets:verify -- --require-dist");
  });

  it("main deploy guards and orders restore, generate, verify data, save, build, verify, deploy", () => {
    for (const needle of [
      "Restore generated assets",
      "Generate assets on cache miss",
      "Verify generated data matches committed data",
      "Save generated assets",
      "Verify static assets",
      "Deploy to Cloudflare Workers",
    ]) {
      expect(step(ci, needle)).toContain(MAIN_ONLY);
    }
    expectOrder(ci, [
      "actions/cache/restore@",
      "npm run data",
      "git diff --exit-code -- public/data scripts/spec/asset-manifest.json",
      "actions/cache/save@",
      "npm run build",
      "npm run assets:verify -- --require-dist",
      "npx cf deploy --prebuilt",
    ]);
  });

  it("refresh workflow is manual/scheduled and seeds artifact/cache", () => {
    expect(refresh).toContain("workflow_dispatch:");
    expect(refresh).toContain("schedule:");
    expect(refresh).toContain("npm run data");
    expect(refresh).toContain("npm run assets:verify");
    expect(refresh).toMatch(/actions\/upload-artifact@[0-9a-f]{40}/);
    expect(refresh).toMatch(/actions\/cache\/save@[0-9a-f]{40}/);
    expect(refresh).toContain("git diff --quiet -- public/data scripts/spec/asset-manifest.json");
  });

  it("refresh workflow orders validation, generation, verify, artifact, cache, drift check", () => {
    expectOrder(refresh, [
      "npm test",
      "npm run data",
      "npm run assets:verify",
      "actions/upload-artifact@",
      "actions/cache/save@",
      "git diff --quiet -- public/data scripts/spec/asset-manifest.json",
    ]);
    expect(step(refresh, "actions/cache/save@")).toContain(
      "if: github.ref == 'refs/heads/main'",
    );
    expect(step(refresh, "actions/cache/save@")).toContain("continue-on-error: true");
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
    expect(smokeStep).toContain("for attempt in 1 2 3");
    expect(smokeStep).toContain("sleep 5");
    expect(smokeStep).toContain("SMOKE_BASE_URL: https://gta-tools.kody-shi.workers.dev");

    const rollbackStep = step(ci, "npx wrangler rollback --yes");
    expect(rollbackStep).toContain("if: failure() && steps.smoke.outcome == 'failure'");
    expect(rollbackStep).toContain("CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}");
    expect(rollbackStep).toContain("CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}");

    expectOrder(ci, [
      "npx cf deploy --prebuilt",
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

  it("pins every GitHub Action to a full commit SHA with a readable tag comment", () => {
    for (const workflow of [ci, refresh]) {
      const uses = [...workflow.matchAll(/^\s*uses:\s*(\S+)(.*)$/gm)];
      expect(uses.length).toBeGreaterThan(0);
      for (const [, ref, rest] of uses) {
        expect(ref).toMatch(/^actions\/[a-z0-9-]+(?:\/[a-z0-9-]+)?@[0-9a-f]{40}$/);
        expect(rest).toMatch(/# v\d+/);
      }
      expect(workflow).not.toMatch(/uses:\s*\S+@v\d+/);
    }
    expect(ci).toMatch(/actions\/checkout@[0-9a-f]{40}/);
    expect(refresh).toMatch(/actions\/checkout@[0-9a-f]{40}/);
  });

  it("configures weekly Dependabot updates for npm and GitHub Actions", () => {
    expect(dependabot).toMatch(/^version:\s*["']?2["']?\s*$/m);
    const updates = dependabot.split(/^\s*-\s+(?=package-ecosystem:)/m).slice(1);
    const hasUpdate = (ecosystem: string) =>
      updates.some(
        (update) =>
          new RegExp(`package-ecosystem:\\s*["']?${ecosystem}["']?\\s*$`, "m").test(update) &&
          /directory:\s*["']?\/["']?\s*$/m.test(update) &&
          /interval:\s*["']?weekly["']?\s*$/m.test(update),
      );
    expect(hasUpdate("npm")).toBe(true);
    expect(hasUpdate("github-actions")).toBe(true);
  });

  it("runs high-severity npm audit in CI after install", () => {
    expect(ci).toContain("npm audit --audit-level=high");
    expectOrder(ci, ["npm ci", "npm audit --audit-level=high", "npm run test:coverage"]);
  });

  it("runs coverage and browser tests before build", () => {
    expect(ci).toContain("npm run test:coverage");
    expect(ci).toContain("npx playwright install --with-deps chromium");
    expect(ci).toContain("npm run test:e2e");
    expectOrder(ci, ["npm run test:coverage", "npm run test:e2e", "npm run build"]);
  });

  it("pins the visual baseline environment and installs Noto CJK fonts", () => {
    expect(ci).toContain("runs-on: ubuntu-24.04");
    expect(ci).not.toContain("runs-on: ubuntu-latest");
    const fontStep = step(ci, "fonts-noto-cjk");
    expect(fontStep).toContain("sudo apt-get install -y fonts-noto-cjk");
    expectOrder(ci, [
      "npx playwright install --with-deps chromium",
      "fonts-noto-cjk",
      "npm run test:e2e",
    ]);
  });

  it("uploads coverage and Playwright failure artifacts", () => {
    expect(ci).toContain("name: coverage");
    expect(ci).toContain("path: coverage/");
    expect(ci).toContain("name: playwright-report");
    expect(ci).toContain("playwright-report/");
    expect(ci).toContain("test-results/");
    expect(ci).toContain("actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4");
  });

  it("runs the static resource guard after setup and before install", () => {
    expect(ci).toContain("npm run guard:resources");
    expect(step(ci, "npm run guard:resources")).toContain("npm run guard:resources");
    expectOrder(ci, [
      "actions/checkout@",
      "actions/setup-node@",
      "npm run guard:resources",
      "npm ci",
    ]);
    expect(pkg.scripts?.["guard:resources"]).toBe("node scripts/check-resources.ts");
  });
});
