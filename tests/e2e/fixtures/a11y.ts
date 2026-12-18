import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

// Known color contrast issue is tracked separately; serious/critical findings fail checks.
export const ALLOWED_RULES = ["color-contrast"];

export async function runAxe(page: Page): Promise<{
  blocking: Awaited<ReturnType<AxeBuilder["analyze"]>>["violations"];
  concerns: Awaited<ReturnType<AxeBuilder["analyze"]>>["violations"];
}> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  return {
    blocking: results.violations.filter(
      (violation) =>
        (violation.impact === "critical" || violation.impact === "serious") &&
        !ALLOWED_RULES.includes(violation.id),
    ),
    concerns: results.violations.filter(
      (violation) => violation.impact === "moderate" || violation.impact === "minor",
    ),
  };
}
