import { expect, test } from "@playwright/test";
import { firstTrackablePoint } from "./fixtures/data";
import { stubTiles, seedProgress } from "./fixtures/tiles";

test("progress survives reload", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/collect");
  const point = firstTrackablePoint();
  await page.goto(`/collect/${point.n}`);
  const marker = page.getByRole("button", { name: /标记|已找到/ }).first();
  await marker.click();
  await page.reload();
  await expect(page.getByRole("button", { name: /已找到/ }).first()).toBeVisible();
});

test("storage event updates a second tab", async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await stubTiles(a);
  await seedProgress(a);
  await a.goto("/collect");
  await b.goto("/collect");
  const before = await b.locator("main").innerText();
  const point = firstTrackablePoint();
  await a.goto(`/collect/${point.n}`);
  await a.getByRole("button", { name: /标记|已找到/ }).first().click();
  await expect(b.locator("main")).not.toHaveText(before);
});
