import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProgressIndexData } from "../data/types";
import { importJson, reset } from "../lib/store";
import { importFeedback, MorePage } from "./MorePage";

const dataMock = vi.hoisted(() => ({
  useAsync: vi.fn(),
  loadProgressIndex: vi.fn(),
  loadPlaces: vi.fn(),
}));

vi.mock("../lib/data", () => ({
  useAsync: dataMock.useAsync,
  loadProgressIndex: dataMock.loadProgressIndex,
  loadPlaces: dataMock.loadPlaces,
}));

const index: ProgressIndexData = {
  snapshot: "2026-12-16",
  trackable: { a: ["k1", "k2"], b: ["k3"] },
  ownable: ["o1", "o2"],
};

function renderPage(): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(MorePage)));
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("MorePage", () => {
  it("loads the progress index and renders valid totals, unknown counts, prune action, and snapshot", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
    });
    reset();
    importJson({ app: "gta-tools", version: 1, found: ["k1", "bad"], owned: ["o2", "bad"] });
    dataMock.useAsync.mockReturnValue({ data: index, error: false, loading: false, retry: vi.fn() });

    const html = renderPage();

    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadProgressIndex);
    expect(html).toContain("1/3");
    expect(html).toContain("1/2");
    expect(html).toContain("失效点位");
    expect(html).toContain("失效物品");
    expect(html).toContain("清理失效进度");
    expect(html).toContain("快照日期 2026-12-16");
    expect(html).toContain("游戏版本 1.0.2.1");
    expect(html).toContain("版本 v0.1.0 · 构建 abc1234");
  });

  it("keeps progress controls accessible while the progress index loads", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
    });
    reset();
    dataMock.useAsync.mockReturnValue({ data: null, error: false, loading: true, retry: vi.fn() });

    const html = renderPage();

    expect(html).toContain('role="status"');
    expect(html).toContain("加载中");
    expect(html).toContain("导出进度");
    expect(html).toContain("导入进度");
    expect(html).toContain("重置进度");
    expect(html).toContain("数据来源");
  });

  it("keeps progress controls accessible when the progress index fails", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
    });
    reset();
    dataMock.useAsync.mockReturnValue({ data: null, error: true, loading: false, retry: vi.fn() });

    const html = renderPage();

    expect(html).toContain('role="alert"');
    expect(html).toContain("数据加载失败");
    expect(html).toContain("重试");
    expect(html).toContain("导出进度");
    expect(html).toContain("导入进度");
    expect(html).toContain("重置进度");
  });

  it("lists gta-6-map.com as a vehicle location source", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
    });
    reset();
    dataMock.useAsync.mockReturnValue({ data: index, error: false, loading: false, retry: vi.fn() });

    const html = renderPage();

    expect(html).toContain("gta-6-map.com");
    expect(html).toContain('href="https://gta-6-map.com/"');
  });

  it("collapses secondary sources behind a details toggle", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
    });
    reset();
    dataMock.useAsync.mockReturnValue({ data: index, error: false, loading: false, retry: vi.fn() });

    const html = renderToStaticMarkup(createElement(MorePage));

    const detailsAt = html.indexOf('<details class="source-more">');
    expect(detailsAt).toBeGreaterThan(-1);
    expect(html).toContain("<summary>其他来源（5）</summary>");
    expect(html.indexOf("https://leonidapedia.wiki/downloads/")).toBeLessThan(detailsAt);
    expect(html.indexOf("https://jeanropke.github.io/GTAVIMap/")).toBeLessThan(detailsAt);
    expect(html.indexOf("https://vice.city")).toBeLessThan(detailsAt);
    expect(html.indexOf("https://gta6help.com")).toBeGreaterThan(detailsAt);
  });

  it("describes vice.city as online supplemental images and character index only", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
    });
    reset();
    dataMock.useAsync.mockReturnValue({ data: index, error: false, loading: false, retry: vi.fn() });

    const html = renderPage();

    expect(html).toContain("在线补充图片与角色索引");
    expect(html).not.toContain("服饰、载具、帮派数据");
  });

  it("maps import results to exact feedback copy", () => {
    expect(importFeedback({ ok: true })).toBe("导入成功");
    expect(importFeedback({ ok: false, reason: "invalid" })).toBe("文件格式不正确");
    expect(importFeedback({ ok: false, reason: "storage" })).toBe(
      "导入成功，但本地存储不可用，刷新后会丢失",
    );
  });
});
