// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FirstRunTips } from "./FirstRunTips";

const KEY = "gta-tools:onboarding-v1";

function stubStorage(data = new Map<string, string>()) {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
  return data;
}

function renderTips(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <FirstRunTips />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  stubStorage();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("FirstRunTips", () => {
  it("shows tips on /map and /collect, not on /guide", () => {
    for (const path of ["/map", "/collect", "/collect/cars"]) {
      const { unmount } = renderTips(path);
      const note = screen.getByRole("note");
      expect(note.textContent).toContain("勾选找到点位");
      expect(note.textContent).toContain("在图层面板打开需要的分类");
      expect(note.textContent).toContain("进度只存在本机，可在更多页导出备份");
      expect(screen.getByRole("button", { name: "知道了" })).toBeTruthy();
      unmount();
    }

    renderTips("/guide");
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("clicking 知道了 hides tips and writes gta-tools:onboarding-v1 = 1", () => {
    const data = stubStorage();
    renderTips("/map");

    expect(screen.getByRole("note")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "知道了" }));

    expect(screen.queryByRole("note")).toBeNull();
    expect(data.get(KEY)).toBe("1");
  });

  it("hides tips on mount when the key is pre-set", () => {
    stubStorage(new Map([[KEY, "1"]]));
    renderTips("/map");

    expect(screen.queryByRole("note")).toBeNull();
  });
});
