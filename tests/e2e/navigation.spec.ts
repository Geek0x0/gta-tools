import { expect, test, type Page } from "@playwright/test";
import { stubTiles, seedProgress } from "./fixtures/tiles";

const routes = [
  "/map",
  "/collect",
  "/collect/native_stunt_jumps",
  "/platinum",
  "/guide",
  "/guide/story",
  "/guide/gangs",
  "/guide/robberies",
  "/guide/codes",
  "/guide/cheats",
  "/catalog",
  "/catalog/vehicles",
  "/more",
];

async function expectNoOverflow(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(dimensions.scrollWidth, `horizontal overflow: ${dimensions.scrollWidth} > ${dimensions.clientWidth}`).toBeLessThanOrEqual(
    dimensions.clientWidth,
  );
}

for (const path of routes) {
  test(`${path} renders`, async ({ page }) => {
    await stubTiles(page);
    await seedProgress(page);
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("nav a[aria-current='page']")).toHaveCount(path === "/platinum" ? 0 : 1);
  });

  test(`${path} does not overflow horizontally`, async ({ page }) => {
    await stubTiles(page);
    await seedProgress(page);
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await expectNoOverflow(page);
  });
}

test("unknown routes redirect to /map", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/this-route-does-not-exist");
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator("main")).toBeVisible();
});
