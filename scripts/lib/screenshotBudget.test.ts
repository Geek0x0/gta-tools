import { readdirSync, statSync } from "node:fs";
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
  it("requires generated baselines and enforces per-file and total budgets", () => {
    expect(checkScreenshotBudget(process.cwd())).toEqual([]);
  });
});
