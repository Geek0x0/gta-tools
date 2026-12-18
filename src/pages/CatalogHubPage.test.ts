import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProgressIndexData } from "../data/types";
import { CatalogHubPage } from "./CatalogHubPage";

const dataMock = vi.hoisted(() => ({
  useAsync: vi.fn(),
  loadProgressIndex: vi.fn(),
  loadCatalog: vi.fn(),
  loadVehicles: vi.fn(),
  loadWeapons: vi.fn(),
  loadAnimals: vi.fn(),
  loadStores: vi.fn(),
}));

vi.mock("../lib/data", () => dataMock);

const storeMock = vi.hoisted(() => ({
  useProgress: vi.fn(),
}));

vi.mock("../lib/store", () => storeMock);

const index: ProgressIndexData = {
  snapshot: "2026-12-16",
  trackable: { a: ["k1"] },
  ownable: ["o1", "o2"],
};

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("CatalogHubPage", () => {
  it("uses the progress index for valid owned totals and keeps row loaders", () => {
    storeMock.useProgress.mockReturnValue({ found: [], owned: ["o2", "bad"] });
    dataMock.useAsync.mockImplementation((loader: unknown) => ({
      data: loader === dataMock.loadProgressIndex ? index : null,
      error: false,
      loading: false,
      retry: vi.fn(),
    }));

    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(CatalogHubPage)),
    );

    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadProgressIndex);
    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadCatalog);
    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadVehicles);
    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadWeapons);
    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadAnimals);
    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadStores);
    expect(html).toContain('>1<span class="hero-total">/2</span>');
    expect(html).toContain("width:50%");
  });

  it("keeps the hub and independent rows when one loader fails", () => {
    storeMock.useProgress.mockReturnValue({ found: [], owned: ["o2"] });
    const retry = vi.fn();
    dataMock.useAsync.mockImplementation((loader: unknown) => {
      if (loader === dataMock.loadProgressIndex) {
        return { data: index, error: false, loading: false, retry: vi.fn() };
      }
      if (loader === dataMock.loadCatalog) {
        return { data: null, error: true, loading: false, retry };
      }
      if (loader === dataMock.loadVehicles) {
        return { data: { vehicles: [{ id: "v1" }, { id: "v2" }] }, error: false, loading: false, retry: vi.fn() };
      }
      return { data: null, error: false, loading: false, retry: vi.fn() };
    });

    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(CatalogHubPage)),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("数据加载失败");
    expect(html).toContain("重试");
    expect(html).toContain("图鉴");
    expect(html).toContain("服饰");
    expect(html).toContain("载具");
    expect(html).toContain('class="hub-value num">2</span>');
  });
});
