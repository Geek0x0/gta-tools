import { expect, test } from "@playwright/test";
import { stubTiles, seedProgress } from "./fixtures/tiles";

test("mobile flows", async ({ page }, info) => {
  test.skip(!info.project.name.includes("mobile"), "mobile only");
  await stubTiles(page); await seedProgress(page);
  await page.goto("/catalog/vehicles");
  await expect(page.locator("main")).toBeVisible();
  await page.goto("/map");
  await page.getByRole("button", { name: "筛选" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goto("/more");
  await expect(page.locator("main")).toBeVisible();
});
