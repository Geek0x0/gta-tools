import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const MAX_FILE_BYTES = 1_048_576;
const MAX_TOTAL_BYTES = 15 * 1_048_576;

export function checkScreenshotBudget(root: string): string[] {
  const screenshots = join(root, "tests/e2e/__screenshots__");
  let entries;
  try {
    entries = readdirSync(screenshots, { withFileTypes: true });
  } catch {
    return [`${screenshots}: screenshot directory missing; run npm run test:visual:update first`];
  }

  const violations: string[] = [];
  let total = 0;
  const visit = (directory: string, children: typeof entries): void => {
    for (const entry of children) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(path, readdirSync(path, { withFileTypes: true }));
      } else if (entry.isFile() && entry.name.endsWith(".png")) {
        const size = statSync(path).size;
        total += size;
        if (size > MAX_FILE_BYTES) violations.push(`${relative(root, path)}: ${size} bytes exceeds 1 MiB`);
      }
    }
  };
  visit(screenshots, entries);
  if (total > MAX_TOTAL_BYTES) violations.push(`screenshot total ${total} bytes exceeds 15 MiB`);
  if (!violations.length && total === 0) violations.push(`${screenshots}: no PNG baselines found`);
  return violations;
}

describe("screenshot baseline budget", () => {
  it("requires generated baselines", () => {
    const root = mkdtempSync(join(tmpdir(), "screenshot-budget-"));
    try {
      expect(checkScreenshotBudget(root).join("\n")).toContain("npm run test:visual:update");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rejects a PNG larger than 1 MiB", () => {
    const root = mkdtempSync(join(tmpdir(), "screenshot-budget-"));
    const screenshots = join(root, "tests/e2e/__screenshots__/desktop");
    mkdirSync(screenshots, { recursive: true });
    try {
      writeFileSync(join(screenshots, "too-large.png"), Buffer.alloc(1_048_577));
      expect(checkScreenshotBudget(root).join("\n")).toContain("exceeds 1 MiB");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rejects a total baseline size larger than 15 MiB", () => {
    const root = mkdtempSync(join(tmpdir(), "screenshot-budget-"));
    const screenshots = join(root, "tests/e2e/__screenshots__/desktop");
    mkdirSync(screenshots, { recursive: true });
    try {
      for (let index = 0; index < 16; index += 1) {
        writeFileSync(join(screenshots, `baseline-${index}.png`), Buffer.alloc(1_048_576));
      }
      expect(checkScreenshotBudget(root).join("\n")).toContain("exceeds 15 MiB");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("enforces budgets on generated repository baselines", () => {
    expect(checkScreenshotBudget(process.cwd())).toEqual([]);
  });
});
