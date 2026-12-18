// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, type InitialEntry } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogData } from "../data/types";
import { navStateKey } from "../lib/navState";
import { CatalogPage } from "./CatalogPage";

const dataMock = vi.hoisted(() => ({
  loadCatalog: vi.fn(),
  loadPlaces: vi.fn(),
  loadStores: vi.fn(),
}));

vi.mock("../lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/data")>();
  return { ...actual, ...dataMock };
});

const catalog: CatalogData = {
  build: "test",
  clothing: [],
  barber: [
    {
      id: "b1",
      en: "Test Hair",
      zh: "测试发型",
      cat: "hairstyle",
      sub: "standard",
      p: 100,
      ch: "J",
    },
    {
      id: "b2",
      en: "Test Beard",
      zh: "测试胡须",
      cat: "facial-hair",
      sub: "standard",
      p: 50,
      ch: "J",
    },
  ],
  tattoos: [
    { id: "t1", en: "Test Tattoo", zh: "测试纹身", part: "torso", v: [{ id: "t1v1", type: null, p: 80 }] },
    { id: "t2", en: "Test Arm", zh: "测试手臂", part: "right-arm", v: [{ id: "t2v1", type: null, p: 90 }] },
  ],
};

const scrollIntoView = vi.fn();

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="search">{location.search}</span>;
}

function renderAt(initialEntries: string | InitialEntry[]) {
  return render(
    <MemoryRouter initialEntries={typeof initialEntries === "string" ? [initialEntries] : initialEntries}>
      <Routes>
        <Route
          path="/catalog/:tab"
          element={
            <>
              <LocationProbe />
              <CatalogPage />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

function row(container: HTMLElement, id: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[data-item-id="${id}"]`);
}

function manyBarberItems(count: number): CatalogData["barber"] {
  return Array.from({ length: count }, (_, i) => ({
    id: `b${i}`,
    en: `Hair ${i}`,
    zh: `发型${i}`,
    cat: "hairstyle",
    sub: "standard",
    p: 100 + i,
    ch: "J" as const,
  }));
}

beforeEach(() => {
  sessionStorage.clear();
  scrollIntoView.mockReset();
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  dataMock.loadCatalog.mockResolvedValue(catalog);
  dataMock.loadPlaces.mockResolvedValue({ snapshot: "2026-12-16", groups: [], points: [] });
  dataMock.loadStores.mockResolvedValue({ stores: [] });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("barber and tattoo deep links", () => {
  it("highlights and scrolls to the barber row named by the item param", async () => {
    const { container } = renderAt("/catalog/barber?item=b1");

    await screen.findByText("测试发型");
    await waitFor(() => expect(row(container, "b1")?.classList.contains("deep-link-target")).toBe(true));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(screen.getByTestId("search").textContent).toBe("?item=b1");
  });

  it("highlights and scrolls to the tattoo row named by the item param", async () => {
    const { container } = renderAt("/catalog/tattoos?item=t1");

    await screen.findByText("测试纹身");
    await waitFor(() => expect(row(container, "t1")?.classList.contains("deep-link-target")).toBe(true));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(screen.getByTestId("search").textContent).toBe("?item=t1");
  });

  it("resets a hiding query to the barber item name before highlighting", async () => {
    sessionStorage.setItem(navStateKey("seed:/catalog/barber", "query"), JSON.stringify("不存在的名字"));
    const { container } = renderAt([{ pathname: "/catalog/barber", search: "?item=b1", key: "seed" }]);

    await waitFor(() => expect((screen.getByPlaceholderText("搜索中文或英文名称") as HTMLInputElement).value).toBe("测试发型"));
    await waitFor(() => expect(row(container, "b1")?.classList.contains("deep-link-target")).toBe(true));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(screen.getByTestId("search").textContent).toBe("?item=b1");
  });

  it("resets a hiding part filter to the tattoo item name before highlighting", async () => {
    sessionStorage.setItem(navStateKey("seed:/catalog/tattoos", "part"), JSON.stringify("head-neck"));
    const { container } = renderAt([{ pathname: "/catalog/tattoos", search: "?item=t1", key: "seed" }]);

    await waitFor(() => expect(row(container, "t1")?.classList.contains("deep-link-target")).toBe(true));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(screen.getByTestId("search").textContent).toBe("?item=t1");
  });

  it("clears an unknown barber item param and leaves every row unhighlighted", async () => {
    const { container } = renderAt("/catalog/barber?item=missing");

    await screen.findByText("测试发型");
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(""));
    expect(container.querySelectorAll(".deep-link-target")).toHaveLength(0);
  });

  it("clears an unknown tattoo item param and leaves every row unhighlighted", async () => {
    const { container } = renderAt("/catalog/tattoos?item=missing");

    await screen.findByText("测试纹身");
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(""));
    expect(container.querySelectorAll(".deep-link-target")).toHaveLength(0);
  });

  it("advances one load-more click past a deep-linked target beyond the first page", async () => {
    dataMock.loadCatalog.mockResolvedValue({ ...catalog, barber: manyBarberItems(200) });
    const { container } = renderAt("/catalog/barber?item=b100");
    const rendered = () => container.querySelectorAll("[data-item-id]").length;

    // The target sits past the default 60-row page, so pagination widens to 101.
    await waitFor(() => expect(rendered()).toBe(101));
    await waitFor(() => expect(row(container, "b100")?.classList.contains("deep-link-target")).toBe(true));

    fireEvent.click(screen.getByRole("button", { name: "加载更多" }));

    // One click must advance from the 101 visible rows to 161, not from the
    // stored default of 60 (which would leave the click looking like a no-op).
    await waitFor(() => expect(rendered()).toBe(161));
    expect(screen.getByRole("button", { name: "加载更多" })).toBeTruthy();
  });
});
