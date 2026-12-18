import { expect, test } from "@playwright/test";
import { firstTrackablePoint } from "./fixtures/data";
import { waitForMap } from "./fixtures/map";
import { seedProgress, stubTiles } from "./fixtures/tiles";

test("deep link opens the point card and marks it found", async ({ page }) => {
  const point = firstTrackablePoint();
  await stubTiles(page);
  await seedProgress(page);
  await page.goto(`/map?place=${encodeURIComponent(point.k)}`);
  await waitForMap(page);
  const dialog = page.getByRole("dialog", { name: point.n });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "标记为已找到" }).click();
  await expect(dialog.getByRole("button", { name: "已找到" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await waitForMap(page);
  await expect(page.getByRole("dialog", { name: point.n }).getByRole("button", { name: "已找到" })).toBeVisible();
});

test("bogus place key does not crash", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/map?place=not-a-real-place");
  await waitForMap(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("route mode shows the strip and advances stops", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/map?route=native_keypad_safes");
  await waitForMap(page);
  await expect(page.locator(".route-strip")).toContainText("路书 ·");
  const next = page.getByRole("button", { name: "下一个" });
  await expect(next).toBeEnabled();
  await next.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const firstName = await dialog.getAttribute("aria-label");
  await dialog.getByRole("button", { name: "标记为已找到" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).not.toHaveAttribute("aria-label", firstName ?? "");
});

test("HD probe failure falls back to aerial with a notice", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page, { base: "map" });
  await page.goto("/map");
  await expect(page.locator(".map-notice")).toHaveText("高清底图加载失败，已切换到卫星图");
  await expect(page.getByRole("button", { name: "卫星" })).toHaveAttribute("aria-pressed", "true");
});

test("data failure shows retry and recovers", async ({ page }) => {
  let failed = false;
  await page.route("**/data/places.json", async (route) => {
    if (!failed) {
      failed = true;
      await route.fulfill({ status: 500, body: "temporary failure" });
      return;
    }
    await route.continue();
  });
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/map");
  await page.getByRole("button", { name: "重试" }).click();
  await waitForMap(page);
});

test("default zoom renders clusters", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/map");
  await waitForMap(page);
  await expect.poll(() => page.locator(".cluster").count()).toBeGreaterThan(0);
});

test("quick layer and base switches update aria state", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/map");
  await waitForMap(page);
  const aerial = page.getByRole("button", { name: "卫星" });
  await expect(aerial).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("group").getByRole("button", { name: "特技" }).click();
  await expect(page.getByRole("group").getByRole("button", { name: "特技" })).toHaveClass(/on/);
  await page.getByRole("button", { name: "卫星" }).click();
  await expect(aerial).toHaveAttribute("aria-pressed", "true");
});
