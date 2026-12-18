import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EmptyState, ErrorState, LoadingState } from "./AsyncState";

describe("AsyncState", () => {
  it("LoadingState renders status role and loading copy", () => {
    const html = renderToStaticMarkup(createElement(LoadingState));
    expect(html).toContain('role="status"');
    expect(html).toContain("加载中");
  });

  it("ErrorState renders alert role, label, and retry button", () => {
    const onRetry = vi.fn();
    const html = renderToStaticMarkup(
      createElement(ErrorState, { onRetry, label: "数据加载失败" }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("数据加载失败");
    expect(html).toContain("重试");
    expect(html).toContain('type="button"');
  });

  it("EmptyState renders children and optional action button label", () => {
    const html = renderToStaticMarkup(
      createElement(EmptyState, {
        action: { label: "清除筛选", onClick: () => {} },
        children: "没有条目",
      }),
    );
    expect(html).toContain("没有条目");
    expect(html).toContain("清除筛选");
  });
});
