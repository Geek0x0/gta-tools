// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate, type InitialEntry } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AnimalsData,
  CatalogData,
  PlacesData,
  StoresData,
  VehiclesData,
  WeaponsData,
} from "../data/types";
import { navStateKey } from "../lib/navState";
import { CatalogPage } from "./CatalogPage";

const dataMock = vi.hoisted(() => ({
  loadCatalog: vi.fn(),
  loadPlaces: vi.fn(),
  loadStores: vi.fn(),
  loadVehicles: vi.fn(),
  loadWeapons: vi.fn(),
  loadAnimals: vi.fn(),
}));

vi.mock("../lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/data")>();
  return { ...actual, ...dataMock };
});

const vicecityMock = vi.hoisted(() => ({ loadVcClothing: vi.fn() }));

vi.mock("../lib/vicecity", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/vicecity")>();
  return { ...actual, ...vicecityMock };
});

const catalog: CatalogData = {
  build: "test",
  clothing: [
    {
      id: "c1",
      en: "Test Shirt",
      zh: "测试衬衫",
      sec: "tops",
      sub: "t-shirts",
      v: [{ id: "c1v1", en: "Red", zh: "红色", p: 10, ch: null }],
    },
    {
      id: "c2",
      en: "Test Pants",
      zh: "测试长裤",
      sec: "bottoms",
      sub: "jeans",
      v: [{ id: "c2v1", en: "Blue", zh: "蓝色", p: 20, ch: null }],
    },
    {
      id: "wt1",
      en: "Gold Watch",
      zh: "金表",
      sec: "accessories",
      sub: "watches",
      v: [{ id: "wt1v1", en: "Gold", zh: "金色", p: 500, ch: null }],
    },
  ],
  barber: [],
  tattoos: [],
};

const places: PlacesData = { snapshot: "2026-12-16", groups: [], points: [] };
const stores: StoresData = { stores: [] };

const vehicles: VehiclesData = {
  types: ["跑车"],
  typeGroups: [{ label: "乘用与越野", types: ["跑车"] }],
  collectionTypes: [
    { id: "all", label: "全部" },
    { id: "rare", label: "稀有" },
    { id: "limited", label: "限定" },
    { id: "easter_egg", label: "彩蛋" },
    { id: "gang", label: "帮派据点" },
    { id: "street", label: "普通车" },
  ],
  vehicles: [
    { id: "v1", en: "Banshee", zh: "女妖", cat: "rare", types: ["跑车"] },
    { id: "v2", en: "Comet", zh: "彗星", cat: "street", types: ["跑车"] },
  ],
};

const weapons: WeaponsData = {
  weapons: [{ id: "w1", en: "Pistol", zh: "手枪", desc: "可靠的手枪", g: "handguns", r: null }],
  equipment: [],
};

const animals: AnimalsData = { animals: [{ id: "a1", en: "Deer", zh: "鹿", desc: "林地动物", g: "Land" }] };

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="search">{location.search}</span>;
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      返回
    </button>
  );
}

function renderAt(initialEntries: string | InitialEntry[], { withBack = false }: { withBack?: boolean } = {}) {
  return render(
    <MemoryRouter initialEntries={typeof initialEntries === "string" ? [initialEntries] : initialEntries}>
      {withBack && <BackButton />}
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

function detailTitle(container: HTMLElement): string | undefined {
  return container.querySelector(".detail-title")?.textContent ?? undefined;
}

beforeEach(() => {
  sessionStorage.clear();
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
  dataMock.loadPlaces.mockResolvedValue(places);
  dataMock.loadStores.mockResolvedValue(stores);
  dataMock.loadVehicles.mockResolvedValue(vehicles);
  dataMock.loadWeapons.mockResolvedValue(weapons);
  dataMock.loadAnimals.mockResolvedValue(animals);
  vicecityMock.loadVcClothing.mockResolvedValue(null);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("catalog detail deep links", () => {
  it("opens the clothing detail named by the item param", async () => {
    const { container } = renderAt("/catalog/clothing?item=c1");

    await waitFor(() => expect(detailTitle(container)).toBe("测试衬衫"));
    expect(screen.getByTestId("search").textContent).toBe("?item=c1");
  });

  it("opens the watch detail named by the item param", async () => {
    const { container } = renderAt("/catalog/watches?item=wt1");

    await waitFor(() => expect(detailTitle(container)).toBe("金表"));
  });

  it("clears an item param that matches no item and opens no detail", async () => {
    const { container } = renderAt("/catalog/clothing?item=missing");

    await screen.findByText("测试衬衫");
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(""));
    expect(detailTitle(container)).toBeUndefined();
  });

  it("opens the vehicle detail named by the item param", async () => {
    const { container } = renderAt("/catalog/vehicles?item=v1");

    await waitFor(() => expect(detailTitle(container)).toBe("女妖"));
    expect(screen.getByTestId("search").textContent).toBe("?item=v1");
  });

  it("opens the weapon detail named by the item param", async () => {
    const { container } = renderAt("/catalog/weapons?item=w1");

    await waitFor(() => expect(detailTitle(container)).toBe("手枪"));
  });

  it("opens the animal detail named by the item param", async () => {
    const { container } = renderAt("/catalog/animals?item=a1");

    await waitFor(() => expect(detailTitle(container)).toBe("鹿"));
  });

  it("writes the item param when a card opens and removes it when the detail closes", async () => {
    renderAt("/catalog/clothing");

    fireEvent.click(await screen.findByText("测试衬衫"));
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe("?item=c1"));

    fireEvent.click(screen.getByRole("button", { name: "关闭" }));
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(""));
  });

  it("lets the item param win over a stale open nav state", async () => {
    sessionStorage.setItem(navStateKey("seed:/catalog/clothing", "open"), JSON.stringify("c2"));
    const { container } = renderAt([{ pathname: "/catalog/clothing", search: "?item=c1", key: "seed" }]);

    await waitFor(() => expect(detailTitle(container)).toBe("测试衬衫"));
    expect(detailTitle(container)).not.toBe("测试长裤");
    expect(screen.getByTestId("search").textContent).toBe("?item=c1");
  });

  it("closes the clothing detail when the item param disappears on Back", async () => {
    const { container } = renderAt("/catalog/clothing", { withBack: true });

    fireEvent.click(await screen.findByText("测试衬衫"));
    await waitFor(() => expect(detailTitle(container)).toBe("测试衬衫"));

    fireEvent.click(screen.getByRole("button", { name: "返回" }));
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(""));
    await waitFor(() => expect(detailTitle(container)).toBeUndefined());
  });

  it("closes the weapon detail when the item param disappears on Back", async () => {
    const { container } = renderAt("/catalog/weapons", { withBack: true });

    fireEvent.click(await screen.findByText("手枪"));
    await waitFor(() => expect(detailTitle(container)).toBe("手枪"));

    fireEvent.click(screen.getByRole("button", { name: "返回" }));
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(""));
    await waitFor(() => expect(detailTitle(container)).toBeUndefined());
  });
});
