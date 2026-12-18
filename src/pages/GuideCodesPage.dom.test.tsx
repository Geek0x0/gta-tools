import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlacesData } from "../data/types";
import { GuideCodesPage } from "./GuidePlacesPage";

const placesFixture: PlacesData = {
  snapshot: "2026-12-16",
  groups: [{ id: "robberies", en: "Robberies", zh: "抢劫", color: "#000", defaultOn: true, categories: [
    { id: "keypad_doors", en: "Doors", zh: "密码门", count: 2, track: true },
    { id: "native_keypad_safes", en: "Safes", zh: "保险箱", count: 4, track: true },
  ] }],
  points: [
    { k: "door-north", c: "keypad_doors", n: "北区门", a: "北区", code: "1200", x: 1, y: 2, s: "gtavimap" },
    { k: "door-south", c: "keypad_doors", n: "南区门", a: "南区", code: "3400", x: 3, y: 4, s: "gtavimap" },
    { k: "safe-code", c: "native_keypad_safes", n: "明确密码保险箱", a: "明确密码保险箱", d: "保险箱密码：8046。是否出现取决于游戏内的条件。地图位置仅供参考。", x: 5, y: 6, s: "gtavimap" },
    { k: "safe-candidates", c: "native_keypad_safes", n: "候选密码保险箱", a: "候选密码保险箱", d: "可能的代码：6749 / 8256 / 1561 / 1264 / 2935。这个列表可能不完整。", x: 7, y: 8, s: "gtavimap" },
    { k: "safe-game", c: "native_keypad_safes", n: "游戏设定保险箱", a: "游戏设定保险箱", d: "密码由游戏设定。此保险箱有密码引用，", x: 9, y: 10, s: "gtavimap" },
    { k: "safe-none", c: "native_keypad_safes", n: "无密码保险箱", a: "无密码保险箱", d: "此版本未设置密码，其他开启条件可能取决于游戏状态。", x: 11, y: 12, s: "gtavimap" },
  ],
};

const state = vi.hoisted(() => ({ places: null as PlacesData | null }));
state.places = placesFixture;
vi.mock("../lib/data", () => ({
  loadPlaces: () => "places",
  useAsync: (loader: () => string) => ({ data: state[loader() as keyof typeof state], loading: false, error: false, retry: () => {} }),
}));

function renderPage() {
  return render(<MemoryRouter><GuideCodesPage /></MemoryRouter>);
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
});

describe("GuideCodesPage", () => {
  it("groups doors by district", () => {
    renderPage();
    expect(screen.getByText("北区")).toBeTruthy();
    expect(screen.getByText("南区")).toBeTruthy();
  });

  it("filters safes to code-bearing entries", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "有密码" }));
    expect(screen.getByText("明确密码保险箱")).toBeTruthy();
    expect(screen.getByText("候选密码保险箱")).toBeTruthy();
    expect(screen.queryByText("游戏设定保险箱")).toBeNull();
    expect(screen.queryByText("无密码保险箱")).toBeNull();
  });

  it("shows the game-set status without a code block", () => {
    renderPage();
    expect(screen.getByText("游戏设定保险箱")).toBeTruthy();
    const row = screen.getByRole("link", { name: "游戏设定保险箱 密码由游戏设定" });
    expect(row.textContent).toContain("密码由游戏设定");
    expect(row.querySelector(".code")).toBeNull();
  });

  it("filters safes to entries without a code", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "未设置密码" }));
    expect(screen.getByText("无密码保险箱")).toBeTruthy();
    expect(screen.queryByText("明确密码保险箱")).toBeNull();
    expect(screen.queryByText("候选密码保险箱")).toBeNull();
    expect(screen.queryByText("游戏设定保险箱")).toBeNull();
  });
});
