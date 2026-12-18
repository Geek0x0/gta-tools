import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlacesData } from "../data/types";
import { GuideRobberiesPage } from "./GuidePlacesPage";

const placesFixture: PlacesData = {
  snapshot: "2026-12-16",
  groups: [{ id: "robberies", en: "Robberies", zh: "抢劫", color: "#000", defaultOn: true, categories: [
    { id: "bank", en: "Banks", zh: "银行", count: 1, track: true },
    { id: "store", en: "Stores", zh: "商店", count: 1, track: true },
    { id: "native_keypad_safes", en: "Safes", zh: "保险箱", count: 1, track: true },
  ] }],
  points: [
    { k: "bank-1", c: "bank", n: "银行点位", x: 1, y: 2, s: "gtavimap" },
    { k: "store-1", c: "store", n: "商店点位", x: 3, y: 4, s: "gtavimap" },
    { k: "excluded-1", c: "native_keypad_safes", n: "排除点位", x: 5, y: 6, s: "gtavimap" },
  ],
};

const state = vi.hoisted(() => ({ places: null as PlacesData | null }));
state.places = placesFixture;
vi.mock("../lib/data", () => ({
  loadPlaces: () => "places",
  useAsync: (loader: () => string) => ({ data: state[loader() as keyof typeof state], loading: false, error: false, retry: () => {} }),
}));

function renderPage() {
  return render(<MemoryRouter><GuideRobberiesPage /></MemoryRouter>);
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
});

describe("GuideRobberiesPage", () => {
  it("hides excluded robbery categories", () => {
    renderPage();
    expect(screen.getByText("银行点位")).toBeTruthy();
    expect(screen.getByText("商店点位")).toBeTruthy();
    expect(screen.queryByText("排除点位")).toBeNull();
  });

  it("filters points by category chip", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "银行" }));
    expect(screen.getByText("银行点位")).toBeTruthy();
    expect(screen.queryByText("商店点位")).toBeNull();
  });

  it("links each point to the map deep link", () => {
    renderPage();
    for (const [key, name] of [["bank-1", "银行点位"], ["store-1", "商店点位"]]) {
      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("href")).toBe(`/map?place=${encodeURIComponent(key)}`);
    }
  });
});
