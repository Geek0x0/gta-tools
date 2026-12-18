import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { firstTrackablePoint, readPlaces } from "./fixtures/data";
import { stubTiles, seedProgress } from "./fixtures/tiles";

const vehicles = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/vehicles.json"), "utf8")) as {
  vehicles: { id: string }[];
};
const catalog = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/catalog.json"), "utf8")) as {
  barber: { id: string }[];
  tattoos: { id: string }[];
};

test.beforeEach(async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
});

test("catalog item query opens the detail", async ({ page }) => {
  await page.goto(`/catalog/vehicles?item=${catalogId(vehicles.vehicles[0].id)}`);
  await expect(page.locator(".detail-title")).toBeVisible();
  await expect(page).toHaveURL(/item=/);
});

test("barber and tattoo deep links highlight the selected rows", async ({ page }) => {
  const barberId = catalog.barber[0].id;
  const tattooId = catalog.tattoos[0].id;
  await page.goto(`/catalog/barber?item=${encodeURIComponent(barberId)}`);
  await expect(page.locator(`[data-item-id="${barberId}"]`)).toHaveClass(/deep-link-target/);
  await page.goto(`/catalog/tattoos?item=${encodeURIComponent(tattooId)}`);
  await expect(page.locator(`[data-item-id="${tattooId}"]`)).toHaveClass(/deep-link-target/);
});

test("guide codes filter query narrows safes", async ({ page }) => {
  await page.goto("/guide/codes");
  const safeCount = page.locator(".count").first();
  await expect(safeCount).toContainText("共");
  const initialCount = Number((await safeCount.innerText()).match(/\d+/)?.[0]);
  await page.getByRole("button", { name: "有密码" }).click();
  await expect.poll(async () => Number((await safeCount.innerText()).match(/\d+/)?.[0])).toBeLessThan(initialCount);
});

test("map route and collection links stay in sync", async ({ page }) => {
  const point = firstTrackablePoint();
  const category = readPlaces().points.find((candidate) => candidate.k === point.k)!.c;
  const categoryName = readPlaces().groups.flatMap((group) => group.categories).find((candidate) => candidate.id === category)!.zh;

  await page.goto(`/map?route=${encodeURIComponent(category)}`);
  await expect(page.locator(".route-strip strong")).toContainText(categoryName);
  await page.getByRole("button", { name: "下一个" }).click();
  await expect(page.locator(".route-strip")).toBeVisible();

  await page.goto(`/collect/${encodeURIComponent(category)}`);
  await page.getByRole("link", { name: "路书" }).click();
  await expect(page).toHaveURL(new RegExp(`/map\\?route=${category}`));
  await expect(page.locator(".route-strip strong")).toContainText(categoryName);

  await page.goto(`/map?cat=${encodeURIComponent(category)}`);
  await expect(page.locator(".collection-strip strong")).toContainText(categoryName);
  await expect(page.locator(".collection-strip")).toContainText("个点位");
});

function catalogId(id: string): string {
  return encodeURIComponent(id);
}
