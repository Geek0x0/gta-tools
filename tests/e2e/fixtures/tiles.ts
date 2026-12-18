import type { Page } from "@playwright/test";
import type { Progress } from "../../../src/lib/store";

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export async function stubTiles(page: Page): Promise<void> {
  await page.route("**/tiles-aerial/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }),
  );
  await page.route("https://map-tiles.b-cdn.net/**", (route) => route.abort());
  await page.route(/^https:\/\/(vice\.city|gta6help\.com|gtawardrobe\.com)\//, (route) => route.abort());
}

export async function seedProgress(page: Page, patch: Partial<Progress> = {}): Promise<void> {
  const value: Progress = {
    found: [],
    owned: [],
    cats: null,
    base: "aerial",
    labels: true,
    platinumManual: {},
    ...patch,
  };
  await page.addInitScript((data) => localStorage.setItem("gta-tools:v1", JSON.stringify(data)), value);
}
