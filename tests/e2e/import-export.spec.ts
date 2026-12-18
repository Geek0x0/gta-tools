import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { firstTrackablePoint } from "./fixtures/data";
import { stubTiles, seedProgress } from "./fixtures/tiles";

test("export then import restores progress", async ({ page }) => {
  await stubTiles(page);
  const point = firstTrackablePoint();
  await seedProgress(page, { found: [point.k], owned: ["owned-exported-item"] });
  await page.goto("/more");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出进度" }).click();
  const download = await downloadPromise;
  const target = join("/tmp/opencode", download.suggestedFilename());
  await download.saveAs(target);
  const exported = JSON.parse(await readFile(target, "utf8")) as { found: string[]; owned: string[] };
  expect(exported.found).toContain(point.k);
  expect(exported.owned).toContain("owned-exported-item");

  const resetDialog = page.waitForEvent("dialog");
  const resetClick = page.getByRole("button", { name: "重置进度" }).click();
  const confirm = await resetDialog;
  expect(confirm.message()).toBe("确定要清空所有进度吗？此操作无法撤销。");
  await confirm.accept();
  await resetClick;
  await expect(page.locator(".rail-value")).toHaveText(/0\/\d+/);

  await page.getByRole("button", { name: "导入进度" }).click();
  await page.locator('input[type="file"]').setInputFiles(target);
  const dialog = page.getByRole("dialog", { name: "确认导入进度" });
  await expect(dialog).toBeVisible();
  const successDialog = page.waitForEvent("dialog");
  const mergeClick = dialog.getByRole("button", { name: "合并导入" }).click();
  const mergeAlert = await successDialog;
  expect(mergeAlert.message()).toBe("导入成功");
  await mergeAlert.accept();
  await mergeClick;
  await expect(page.locator(".rail-value")).toHaveText(/1\/\d+/);
});

test("invalid file reports 文件格式不正确", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/more");
  await page.getByRole("button", { name: "导入进度" }).click();
  const message = page.waitForEvent("dialog");
  await page.locator('input[type="file"]').setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{bad"),
  });
  expect((await message).message()).toBe("文件格式不正确");
});

test("replace mode replaces existing progress", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page, { found: ["before-found"], owned: ["before-owned"] });
  await page.goto("/more");
  await page.getByRole("button", { name: "导入进度" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "progress.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ app: "gta-tools", version: 1, found: ["incoming-found"], owned: ["incoming-owned"] })),
  });
  const dialog = page.getByRole("dialog", { name: "确认导入进度" });
  await expect(dialog).toBeVisible();
  const successDialog = page.waitForEvent("dialog");
  const replaceClick = dialog.getByRole("button", { name: "覆盖导入" }).click();
  const replaceAlert = await successDialog;
  expect(replaceAlert.message()).toBe("导入成功");
  await replaceAlert.accept();
  await replaceClick;
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("gta-tools:v1") ?? "{}"))).toMatchObject({
    found: ["incoming-found"],
    owned: ["incoming-owned"],
  });
});
