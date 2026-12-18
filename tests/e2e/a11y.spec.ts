import { expect, test } from "@playwright/test";
import { runAxe } from "./fixtures/a11y";
import { seedProgress, stubTiles } from "./fixtures/tiles";

const routes = ["/map", "/collect", "/guide", "/guide/story", "/catalog/vehicles", "/more"];

for (const path of routes) {
  test(`${path} has no blocking axe violations`, async ({ page }) => {
    await stubTiles(page);
    await seedProgress(page);
    await page.goto(path);
    const { blocking, concerns } = await runAxe(page);
    if (concerns.length) {
      test.info().annotations.push({
        type: "axe moderate/minor concerns",
        description: concerns.map((violation) => `${violation.id}: ${violation.help}`).join("\n"),
      });
    }
    expect(blocking, blocking.map((violation) => `${violation.id}: ${violation.help}`).join("\n")).toEqual([]);
  });
}

test("navigation and search are keyboard reachable", async ({ page }, info) => {
  test.skip(info.project.name.includes("mobile"), "desktop navigation layout");
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/map");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "GTA 6 工具箱" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "地图" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "收集" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "攻略" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "图鉴" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "更多" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "全局搜索" })).toBeFocused();
  await page.keyboard.press("Enter");
  const searchbox = page.getByRole("combobox", { name: "搜索条目" });
  await expect(searchbox).toBeFocused();
});

test("filter sheet has an accessible name and closes with Escape", async ({ page }) => {
  await stubTiles(page);
  await seedProgress(page);
  await page.goto("/catalog/vehicles");
  const filterButton = page.getByRole("button", { name: "筛选" });
  await filterButton.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name: "车辆筛选" });
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});
