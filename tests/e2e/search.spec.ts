import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { stubTiles, seedProgress } from "./fixtures/tiles";

const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/vehicles.json"), "utf8")) as { vehicles: { en: string }[] };

test("global search navigates to a vehicle", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/catalog/vehicles");
  const query = data.vehicles[0].en;
  await page.getByRole("button", { name: "全局搜索" }).click();
  await page.getByRole("combobox", { name: "搜索条目" }).fill(query);
  const result = page.getByRole("option").first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/catalog\/vehicles\?item=/);
});
