import { createElement } from "react";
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

    const html = renderToStaticMarkup(createElement(MorePage));

    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadProgressIndex);
    expect(html).toContain("1/3");
    expect(html).toContain("1/2");
    expect(html).toContain("失效点位");
    expect(html).toContain("失效物品");
    expect(html).toContain("清理失效进度");
    expect(html).toContain("快照日期 2026-12-16");
  });

  it("maps import results to exact feedback copy", () => {
    expect(importFeedback({ ok: true })).toBe("导入成功");
    expect(importFeedback({ ok: false, reason: "invalid" })).toBe("文件格式不正确");
    expect(importFeedback({ ok: false, reason: "storage" })).toBe(
      "导入成功，但本地存储不可用，刷新后会丢失",
    );
  });
});
