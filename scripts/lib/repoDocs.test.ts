import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function read(name: string): string {
  return readFileSync(resolve(root, name), "utf8");
}

function exists(name: string): boolean {
  return existsSync(resolve(root, name));
}

const pkg = JSON.parse(read("package.json")) as {
  license?: string;
  scripts?: Record<string, string>;
  engines?: Record<string, string>;
  packageManager?: string;
};

const DOC_FILES = ["README.md", "CONTRIBUTING.md", "LICENSE", "NOTICE.md"];

/** Every `npm run <script>` mentioned in a doc must exist in package.json. */
function documentedScripts(doc: string): string[] {
  return [...doc.matchAll(/npm run ([a-z][a-z0-9:-]*)/g)].map((match) => match[1]);
}

/** Markdown links to repository docs must resolve to real files. */
function documentedDocLinks(doc: string): string[] {
  return [...doc.matchAll(/\]\((\.{0,2}\/?docs\/[^)#\s]+)\)/g)].map((match) => match[1]);
}

describe("repository docs", () => {
  it("ships README, CONTRIBUTING, LICENSE, NOTICE and an MIT package license", () => {
    for (const file of DOC_FILES) {
      expect(exists(file), `missing ${file}`).toBe(true);
    }

    expect(pkg.license).toBe("MIT");

    const license = read("LICENSE");
    expect(license).toContain("MIT License");
    expect(license).toContain("Copyright (c)");
    expect(license).toContain("GTA Tools contributors");
  });

  it("README documents toolchain, commands, environment, and doc links", () => {
    const readme = read("README.md");

    for (const needle of [
      "Node.js >=24 <25",
      "npm@11.21.3",
      "VICE_CITY_API_KEY",
      "docs/data-pipeline.md",
      "docs/deploy-runbook.md",
      "docs/r2-selfhost-plan.md",
      "docs/testing.md",
      "NOTICE.md",
      "LICENSE",
    ]) {
      expect(readme, `README missing: ${needle}`).toContain(needle);
    }

    for (const command of [
      "npm install",
      "npm run dev",
      "npm test",
      "npm run test:coverage",
      "npm run test:e2e",
      "npm run test:visual",
      "npm run build",
      "npm run data",
      "npm run assets:verify",
      "npm run smoke",
      "npm run deploy",
    ]) {
      expect(readme, `README missing command: ${command}`).toContain(command);
    }

    for (const script of documentedScripts(readme)) {
      expect(pkg.scripts, `README documents unknown script: ${script}`).toHaveProperty([script]);
    }
    for (const link of documentedDocLinks(readme)) {
      expect(exists(link.replace(/^\.\//, "")), `README links missing file: ${link}`).toBe(true);
    }

    expect(pkg.engines?.node).toBe(">=24 <25");
    expect(pkg.packageManager).toBe("npm@11.21.3");
  });

  it("README states the permanent project-wide generated-resource policy", () => {
    const readme = read("README.md");

    expect(readme).toContain("public/img");
    expect(readme).toContain("public/tiles-aerial");
    expect(readme).toContain("CI");
    expect(readme).toMatch(/gitignored|不提交|不入库/);
    expect(readme).toMatch(/permanent|永久/);
  });

  it("CONTRIBUTING documents setup, tests, data rules, and a PR checklist", () => {
    const contributing = read("CONTRIBUTING.md");

    for (const needle of [
      "npm install",
      "npm test",
      "npm run test:coverage",
      "npm run test:e2e",
      "npm run test:visual",
      "npm run test:visual:update",
      "npx playwright install chromium",
      "@vitest/coverage-v8",
      "@playwright/test",
      "@axe-core/playwright",
      "npm run assets:verify",
      "scripts/spec/asset-manifest.json",
      "data-refresh.yml",
      "public/img",
      "public/tiles-aerial",
      ".source",
      "PR",
    ]) {
      expect(contributing, `CONTRIBUTING missing: ${needle}`).toContain(needle);
    }

    expect(contributing).toMatch(/^#+\s*.*PR checklist/m);
    for (const script of documentedScripts(contributing)) {
      expect(pkg.scripts, `CONTRIBUTING documents unknown script: ${script}`).toHaveProperty([script]);
    }
    for (const link of documentedDocLinks(contributing)) {
      expect(exists(link.replace(/^\.\//, "")), `CONTRIBUTING links missing file: ${link}`).toBe(true);
    }
  });

  it("documents the testing workflow and accessibility exceptions", () => {
    const testing = read("docs/testing.md");
    for (const needle of [
      "testing-strategy.md",
      "ratchet",
      "network",
      "timezone",
      "npm run test:visual:update",
      "human",
      "coverage/",
      "playwright-report/",
      "trace",
      "HTML report",
      "color-contrast",
      "critical",
      "serious",
      "moderate",
      "minor",
    ]) {
      expect(testing, `testing docs missing: ${needle}`).toContain(needle);
    }
  });

  it("CONTRIBUTING states large/generated resources are CI-only and never stored in the repo", () => {
    const contributing = read("CONTRIBUTING.md");

    expect(contributing).toContain("public/img");
    expect(contributing).toContain("public/tiles-aerial");
    expect(contributing).toContain("CI");
    expect(contributing).toMatch(/gitignored|不提交|不入库/);
    expect(contributing).toMatch(/permanent|永久/);
  });

  it("NOTICE covers every third-party source and excludes it from the MIT license", () => {
    const notice = read("NOTICE.md");

    for (const needle of [
      "LeonidaPedia",
      "GTAVIMap",
      "CC BY 4.0",
      "vi-data",
      "GTA6Help",
      "GTA Wardrobe",
      "vice.city",
      "gta-6-map.com",
      "Rockstar Games",
      "Take-Two",
      "vehicle-locations.json",
    ]) {
      expect(notice, `NOTICE missing: ${needle}`).toContain(needle);
    }

    expect(notice).toMatch(/not covered by the MIT [Ll]icense|MIT [Ll]icense does not cover/);
  });

  it("NOTICE separates static catalog data from optional online and curated sources", () => {
    const notice = read("NOTICE.md");

    // Static catalog/gang/vehicle data is distinct from optional online vice.city data.
    expect(notice).toContain("static");
    expect(notice).toContain("optional");
    expect(notice).toMatch(/online/i);
    expect(notice).toMatch(/images/i);
    expect(notice).toMatch(/index/i);
    // Curated vehicle locations come from gta-6-map.com and record their source in the spec.
    expect(notice).toMatch(/curated vehicle locations/i);
    expect(notice).toMatch(/provenance|来源/);
  });
});
