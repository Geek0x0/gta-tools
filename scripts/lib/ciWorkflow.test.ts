import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ci = readFileSync(resolve(root, ".github/workflows/ci.yml"), "utf8");
const refresh = readFileSync(resolve(root, ".github/workflows/data-refresh.yml"), "utf8");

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

  it("refresh workflow is manual/scheduled and seeds artifact/cache", () => {
    expect(refresh).toContain("workflow_dispatch:");
    expect(refresh).toContain("schedule:");
    expect(refresh).toContain("npm run data");
    expect(refresh).toContain("npm run assets:verify");
    expect(refresh).toContain("actions/upload-artifact@v4");
    expect(refresh).toContain("actions/cache/save@v4");
    expect(refresh).toContain("git diff --quiet -- public/data scripts/spec/asset-manifest.json");
  });
});
