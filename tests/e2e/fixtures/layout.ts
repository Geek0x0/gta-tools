import { expect, type Page } from "@playwright/test";

export async function expectNoOverflow(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(dimensions.scrollWidth, `horizontal overflow: ${dimensions.scrollWidth} > ${dimensions.clientWidth}`).toBeLessThanOrEqual(
    dimensions.clientWidth,
  );
}
