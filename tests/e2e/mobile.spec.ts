import { expect, test } from "@playwright/test";
import { firstTrackablePoint, readPlaces } from "./fixtures/data";
import { seedProgress, stubTiles } from "./fixtures/tiles";

test.beforeEach(async ({ page }, info) => {
  test.skip(!info.project.name.includes("mobile"), "mobile only");
  await stubTiles(page);
});

test("catalog filter sheet opens and closes with 查看 N 项", async ({ page }) => {
  await seedProgress(page);
  await page.goto("/catalog/barber");
  await page.getByRole("button", { name: "筛选" }).click();
  const sheet = page.getByRole("dialog", { name: "筛选" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: /查看 \d+ 项/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "筛选" })).toBeVisible();
});

test("map filter sheet opens and 清除 resets category filters", async ({ page }) => {
  const point = firstTrackablePoint();
  const category = readPlaces().points.find((candidate) => candidate.k === point.k)!.c;
  await seedProgress(page, { cats: [category] });
  await page.goto("/map");
  await page.getByRole("button", { name: "筛选" }).click();
  const sheet = page.getByRole("dialog", { name: "筛选" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "全部关闭" }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("gta-tools:v1") ?? "{}").cats)).toEqual([]);
  await expect.poll(async () =>
    sheet.locator('.filter-panel .group input[type="checkbox"]').evaluateAll((inputs) =>
      inputs.every((input) => !(input as HTMLInputElement).checked && !(input as HTMLInputElement).indeterminate),
    ),
  ).toBe(true);
  await sheet.getByRole("button", { name: "关闭", exact: true }).click();
  await expect(sheet).toBeHidden();
});

test("mobile progress link reaches /more", async ({ page }) => {
  await seedProgress(page);
  await page.goto("/collect");
  await page.getByRole("link", { name: "查看总进度" }).click();
  await expect(page).toHaveURL(/\/more$/);
  await expect(page.locator("main")).toBeVisible();
});

test("Back closes the vehicle filter sheet and keeps the filter", async ({ page }) => {
  await page.goto("/catalog/vehicles");
  const open = page.getByRole("button", { name: "车辆筛选" });
  const sheet = page.getByRole("dialog", { name: "车辆筛选" });
  await open.click();
  await sheet.locator(".chips.wrap .chip:not(.on)").first().click();
  await expect(sheet).toBeHidden();
  const url = page.url();
  await open.click();
  await expect(sheet).toBeVisible();
  await page.waitForFunction(() => history.state?.__overlay);
  await page.goBack();
  await expect(sheet).toBeHidden();
  expect(page.url()).toBe(url);
  await open.click();
  await expect(sheet.locator(".chip.on").filter({ hasNotText: /^全部/ })).toHaveCount(1);
});

test("Back closes global search without leaving the page", async ({ page }) => {
  await page.goto("/guide/cheats");
  await page.getByRole("button", { name: "全局搜索" }).click();
  const dialog = page.getByRole("dialog", { name: "全局搜索" });
  await expect(dialog).toBeVisible();
  await page.waitForFunction(() => history.state?.__overlay);
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/guide\/cheats$/);
});

test("Back closes the map point card", async ({ page }) => {
  const point = firstTrackablePoint();
  await seedProgress(page);
  await page.goto(`/map?place=${encodeURIComponent(point.k)}`);
  const card = page.locator(".point-card");
  await expect(card).toBeVisible();
  const url = page.url();
  await page.waitForFunction(() => history.state?.__overlay);
  await page.goBack();
  await expect(card).toBeHidden();
  expect(page.url()).toBe(url);
});

test("navigating from the open point card leaves no duplicate history entry", async ({ page }) => {
  const point = firstTrackablePoint();
  await seedProgress(page);
  await page.goto("/more");
  await page.goto(`/map?place=${encodeURIComponent(point.k)}`);
  await expect(page.locator(".point-card")).toBeVisible();
  await page.waitForFunction(() => history.state?.__overlay);
  await page.getByRole("link", { name: "收集", exact: true }).click();
  await expect(page).toHaveURL(/\/collect/);
  await page.goBack();
  await expect(page).toHaveURL(/\/map\?place=/);
  await page.goBack();
  await expect(page).toHaveURL(/\/more$/);
});
