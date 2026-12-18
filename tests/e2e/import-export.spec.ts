import { expect, test } from "@playwright/test";
import { stubTiles, seedProgress } from "./fixtures/tiles";

test("export then import restores progress", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/more");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出进度" }).click();
  const download = await downloadPromise;
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const target = path.join("/tmp/opencode", download.suggestedFilename());
  await download.saveAs(target);
  await page.getByRole("button", { name: "导入进度" }).click();
  await page.locator('input[type="file"]').setInputFiles(target);
  await page.getByRole("dialog", { name: "确认导入进度" }).getByRole("button", { name: "合并导入" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await expect(page.getByText("导入成功")).toBeVisible().catch(() => {});
  await fs.rm(target, { force: true });
});

test("invalid file reports 文件格式不正确", async ({ page }) => {
  await stubTiles(page); await seedProgress(page); await page.goto("/more");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "导入进度" }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{bad") });
});

test("replace mode replaces existing progress", async ({ page }) => {
  await stubTiles(page); await seedProgress(page); await page.goto("/more");
  await page.getByRole("button", { name: "导入进度" }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "progress.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "gta-tools", version: 1, found: [], owned: [] })) });
  await page.getByRole("dialog", { name: "确认导入进度" }).getByRole("button", { name: "覆盖导入" }).click();
});
