import { expect, test } from "@playwright/test";
import { firstTrackablePoint, readPlaces } from "./fixtures/data";
import { stubTiles } from "./fixtures/tiles";

test("progress survives reload", async ({ page }) => {
  await stubTiles(page);
  await page.goto("/collect");
  const tips = page.getByRole("button", { name: "知道了" });
  if (await tips.isVisible()) await tips.click();
  const point = firstTrackablePoint();
  const category = readPlaces().points.find((candidate) => candidate.k === point.k)!.c;
  await page.goto(`/collect/${category}`);
  const marker = page.getByRole("checkbox", { name: "已找到" }).first();
  await marker.check({ force: true });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("checkbox", { name: "已找到" }).first()).toBeChecked();
});

test("storage event updates a second tab", async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await stubTiles(a);
  await stubTiles(b);
  await a.goto("/collect");
  await b.goto("/collect");
  const tips = a.getByRole("button", { name: "知道了" });
  if (await tips.isVisible()) await tips.click();
  const totalProgress = b.locator(".rail-value");
  await expect(totalProgress).toHaveText(/0\/\d+/);
  const before = await totalProgress.innerText();
  const point = firstTrackablePoint();
  const category = readPlaces().points.find((candidate) => candidate.k === point.k)!.c;
  await a.goto(`/collect/${category}`);
  await a.getByRole("checkbox", { name: "已找到" }).first().check({ force: true });
  await expect(totalProgress).not.toHaveText(before);
  await expect(totalProgress).toHaveText(/1\/\d+/);
});
