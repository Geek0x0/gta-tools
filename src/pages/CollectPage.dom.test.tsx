// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlaceCategory, PlacePoint, PlacesData } from "../data/types";
import { CollectPage } from "./CollectPage";

const mocks = vi.hoisted(() => {
  const treasure: [string, number][] = [
    ["keypad_doors", 11],
    ["native_cards_jack_of_hearts", 482],
    ["native_keypad_safes", 373],
    ["native_stunt_jumps", 130],
  ];
  const other: [string, number][] = [["native_book_swaps", 1894]];
  const categories: PlaceCategory[] = [...treasure, ...other].map(([id, count]) => ({
    id,
    en: id,
    zh: id,
    count,
    track: true,
  }));
  const points: PlacePoint[] = categories.flatMap((category) =>
    Array.from({ length: category.count }, (_, i) => ({
      k: `${category.id}-${i}`,
      c: category.id,
      n: `${category.id} ${i}`,
      x: 0,
      y: 0,
      s: "gtavimap" as const,
    })),
  );
  const places: PlacesData = {
    snapshot: "2026-12-16",
    groups: [
      {
        id: "treasure",
        en: "Treasure",
        zh: "寻宝类别",
        color: "#111111",
        defaultOn: false,
        categories,
      },
    ],
    points,
    treasureCategories: treasure.map(([id]) => id),
  };
  return {
    places,
    found: ["keypad_doors-0", "native_keypad_safes-0", "native_stunt_jumps-0"],
  };
});

vi.mock("../lib/data", () => ({
  loadPlaces: vi.fn(),
  useAsync: () => ({ data: mocks.places, error: false, loading: false, retry: () => {} }),
}));

vi.mock("../lib/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/store")>();
  return { ...actual, useProgress: () => ({ found: mocks.found }) };
});

function renderCategory(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/collect/:categoryId" element={<CollectPage />} />
        <Route path="/map" element={<p>地图目标</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("CollectPage", () => {
  it("shows treasure progress and the total trackable count", () => {
    render(
      <MemoryRouter>
        <CollectPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("寻宝进度")).toBeTruthy();
    expect(screen.getByText("寻宝")).toBeTruthy();
    expect(screen.getByText("3/996")).toBeTruthy();
    expect(document.querySelector(".hub-hero-value")?.textContent).toBe("3/2890");
    expect(document.querySelector(".hero-total")?.textContent).toBe("/2890");
  });

  it("renders a category page with found progress and map links", () => {
    renderCategory("/collect/keypad_doors");

    expect(screen.getByText("已找到 1/11")).toBeTruthy();
    const pointLink = screen.getByRole("link", { name: /keypad_doors 0/ });
    expect(pointLink.getAttribute("href")).toBe("/map?place=keypad_doors-0");
    expect(screen.getByRole("link", { name: "路书" }).getAttribute("href")).toBe("/map?route=keypad_doors");
  });

  it("filters to unfound and shows 没有条目 with 清除筛选", () => {
    const original = [...mocks.found];
    mocks.found.splice(0, mocks.found.length, ...mocks.places.points.map((point) => point.k));
    try {
      renderCategory("/collect/keypad_doors");
      const chips = screen.getByText("未找到").closest<HTMLElement>(".chips")!;
      fireEvent.click(within(chips).getByRole("button", { name: "未找到" }));

      expect(screen.getByText("没有条目")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "清除筛选" }));
      expect(screen.getByRole("link", { name: /keypad_doors 0/ })).toBeTruthy();
    } finally {
      mocks.found.splice(0, mocks.found.length, ...original);
    }
  });

  it("returns 分类不存在 for an unknown category", () => {
    renderCategory("/collect/not-a-category");

    expect(screen.getByText("分类不存在")).toBeTruthy();
  });
});
