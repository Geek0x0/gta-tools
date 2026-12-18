import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuidePage } from "./GuidePage";

const dataMock = vi.hoisted(() => ({
  useAsync: vi.fn(),
  loadGangs: vi.fn(),
  loadPlaces: vi.fn(),
  loadCheats: vi.fn(),
  loadStory: vi.fn(),
  loadVehicles: vi.fn(),
}));

vi.mock("../lib/data", () => dataMock);

afterEach(() => {
  vi.clearAllMocks();
});

describe("GuidePage", () => {
  it("keeps the guide and independent rows when one loader fails", () => {
    const retry = vi.fn();
    dataMock.useAsync.mockImplementation((loader: unknown) => {
      if (loader === dataMock.loadPlaces) {
        return { data: null, error: true, loading: false, retry };
      }
      if (loader === dataMock.loadStory) {
        return {
          data: { chapters: [{ n: 1, missions: [{ id: "m1" }, { id: "m2" }] }] },
          error: false,
          loading: false,
          retry: vi.fn(),
        };
      }
      if (loader === dataMock.loadVehicles) {
        return { data: { vehicles: Array.from({ length: 594 }) }, error: false, loading: false, retry: vi.fn() };
      }
      return { data: null, error: false, loading: false, retry: vi.fn() };
    });

    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(GuidePage)),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("数据加载失败");
    expect(html).toContain("重试");
    expect(html).toContain("攻略");
    expect(html).toContain("章节攻略");
    expect(html).toContain("帮派据点");
    expect(html).toContain("作弊码");
    expect(html).toContain("车辆获取指南");
    expect(html).toContain('class="hub-value num">594</span>');
    expect(html).toContain('class="hub-value num">2</span>');
  });

  it("keeps independent rows while places loads on the guide hub", () => {
    dataMock.useAsync.mockImplementation((loader: unknown) => {
      if (loader === dataMock.loadPlaces) {
        return { data: null, error: false, loading: true, retry: vi.fn() };
      }
      return { data: null, error: false, loading: false, retry: vi.fn() };
    });

    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(GuidePage)),
    );

    expect(html).toContain('role="status"');
    expect(html).toContain("加载中");
    expect(html).toContain("攻略");
    expect(html).toContain("章节攻略");
    expect(html).toContain("抢劫点位");
  });
});
