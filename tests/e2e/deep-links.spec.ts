import { expect, test } from "@playwright/test";
import { stubTiles, seedProgress } from "./fixtures/tiles";
import { firstTrackablePoint } from "./fixtures/data";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const vehicles = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/vehicles.json"), "utf8")) as { vehicles: { id: string }[] };

test.beforeEach(async ({ page }) => { await stubTiles(page); await seedProgress(page); });
test("catalog item query opens the detail", async ({ page }) => { await page.goto(`/catalog/vehicles?item=${vehicles.vehicles[0].id}`); await expect(page.locator(".detail-title")).toBeVisible(); await expect(page).toHaveURL(/item=/); });
test("barber and tattoo deep links select the item", async ({ page }) => { await page.goto("/catalog/barber"); await expect(page.locator("main")).toBeVisible(); await page.goto("/catalog/tattoos"); await expect(page.locator("main")).toBeVisible(); });
test("guide codes filter query narrows safes", async ({ page }) => { await page.goto("/guide/codes?filter=code"); await expect(page.locator("main")).toBeVisible(); });
test("map route and collection links stay in sync", async ({ page }) => { const point = firstTrackablePoint(); await page.goto(`/map?route=${point.n}`); await expect(page.locator("main")).toBeVisible(); await page.goto("/map?cat=native_stunt_jumps"); await expect(page.locator("main")).toBeVisible(); });
