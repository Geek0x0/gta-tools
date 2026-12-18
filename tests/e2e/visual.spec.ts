import { expect, test, type Page } from "@playwright/test";
import { firstTrackablePoint, firstVehicleId } from "./fixtures/data";
import { waitForMap } from "./fixtures/map";
import { seedProgress, stubTiles } from "./fixtures/tiles";

const routes = [
  ["map", "/map"],
  ["collect", "/collect"],
  ["native-stunt-jumps", "/collect/native_stunt_jumps"],
  ["platinum", "/platinum"],
  ["guide", "/guide"],
  ["guide-story", "/guide/story"],
  ["guide-robberies", "/guide/robberies"],
  ["guide-codes", "/guide/codes"],
  ["guide-cheats", "/guide/cheats"],
  ["catalog", "/catalog"],
  ["catalog-vehicles", "/catalog/vehicles"],
  ["more", "/more"],
] as const;

async function stabilize(page: Page, allowNetworkIdleTimeout = false): Promise<void> {
  await page.addStyleTag({ content: "*{animation:none!important;transition:none!important;caret-color:transparent!important}" });
  await page.evaluate(() => document.fonts.ready);
  if (allowNetworkIdleTimeout) {
    try {
      await page.waitForLoadState("networkidle", { timeout: 5_000 });
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "TimeoutError") throw error;
    }
  } else {
    await page.waitForLoadState("networkidle");
  }
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

async function prepare(page: Page): Promise<void> {
  await stubTiles(page);
  await page.route("**/img/**", (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1\" height=\"1\"/>" }));
  await seedProgress(page, { base: "aerial" });
}

async function stabilizeMap(page: Page): Promise<void> {
  await waitForMap(page);
  const state = () => page.locator(".cluster, .leaflet-marker-icon, .leaflet-overlay-pane canvas").evaluateAll((items) =>
    items.map((item) => `${item.tagName}:${item.className}:${item.getAttribute("style")}:${item.getBoundingClientRect().toJSON().x},${item.getBoundingClientRect().toJSON().y}`).join("|")
  );
  await expect.poll(async () => {
    const first = await state();
    const second = await state();
    return first === second;
  }).toBe(true);
}

test.describe("@visual primary routes", () => {
  for (const [slug, path] of routes) {
    test(`@visual ${slug}`, async ({ page }) => {
      await prepare(page);
      await page.goto(path);
      await stabilize(page, path === "/more");
      if (path === "/map") await stabilizeMap(page);
      await expect(page).toHaveScreenshot(`${slug}.png`, { fullPage: true });
    });
  }

  test("@visual point card", async ({ page }) => {
    const point = firstTrackablePoint();
    await prepare(page);
    await page.goto(`/map?place=${encodeURIComponent(point.k)}`);
    await stabilize(page);
    await stabilizeMap(page);
    await expect(page).toHaveScreenshot("point-card.png", { fullPage: true });
  });

  test("@visual mobile filter sheet", async ({ page }, info) => {
    test.skip(!info.project.name.includes("mobile"), "mobile only");
    await prepare(page);
    await page.goto("/map");
    await stabilize(page);
    await stabilizeMap(page);
    await page.getByRole("button", { name: "筛选" }).click();
    await expect(page.getByRole("dialog", { name: "筛选" })).toBeVisible();
    await stabilize(page);
    await expect(page).toHaveScreenshot("mobile-filter-sheet.png", { fullPage: true });
  });

  test("@visual catalog detail", async ({ page }) => {
    await prepare(page);
    await page.goto(`/catalog/vehicles?item=${encodeURIComponent(firstVehicleId())}`);
    await stabilize(page);
    await expect(page.locator('.vehicle-tab[data-detail="true"]')).toBeVisible();
    await expect(page).toHaveScreenshot("catalog-detail.png", { fullPage: true });
  });
});
