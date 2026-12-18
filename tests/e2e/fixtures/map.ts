import { expect, type Page } from "@playwright/test";

export async function waitForMap(page: Page): Promise<void> {
  await expect(page.locator(".map[data-map-ready=\"1\"]")).toBeVisible();
}
