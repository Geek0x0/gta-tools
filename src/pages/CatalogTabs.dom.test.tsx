// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnimalsData } from "../data/types";
import { AnimalsTab } from "./CatalogTabs";

const dataMock = vi.hoisted(() => ({ loadAnimals: vi.fn() }));

vi.mock("../lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/data")>();
  return { ...actual, loadAnimals: dataMock.loadAnimals };
});

const catalogProps: { places: null } = { places: null };
const catalog: AnimalsData = {
  animals: [
    { id: "deer", en: "Deer", zh: "鹿", desc: "林地动物", g: "Hunting" },
    { id: "trout", en: "Trout", zh: "鳟鱼", desc: "溪流鱼类", g: "Fishing" },
  ],
};

function LocationProbe() {
  const { search } = useLocation();
  return <output aria-label="地址参数">{search}</output>;
}

function renderTab(path = "/catalog/animals") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LocationProbe />
      <AnimalsTab {...catalogProps} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  dataMock.loadAnimals.mockResolvedValue(catalog);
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
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("CatalogTabs", () => {
  it("filters animals by search and shows zero results", async () => {
    renderTab();

    const search = await screen.findByPlaceholderText("搜索中文或英文名称");
    fireEvent.change(search, { target: { value: "not an animal" } });

    expect(screen.queryByText("鹿")).toBeNull();
    expect(document.querySelector(".count")?.textContent).toBe("共 0 项");
  });

  it("applies an animal group chip", async () => {
    renderTab();

    await screen.findByText("鹿");
    fireEvent.click(screen.getByRole("button", { name: "钓鱼" }));

    expect(screen.getByText("鳟鱼")).toBeTruthy();
    expect(screen.queryByText("鹿")).toBeNull();
  });

  it("opens and closes the detail named by the item query", async () => {
    renderTab("/catalog/animals?item=deer");

    await waitFor(() => expect(document.querySelector(".detail-title")?.textContent).toBe("鹿"));
    expect(screen.getByLabelText("地址参数").textContent).toBe("?item=deer");
    fireEvent.click(screen.getByRole("button", { name: "关闭" }));

    await waitFor(() => expect(screen.getByLabelText("地址参数").textContent).toBe(""));
    expect(document.querySelector(".detail-title")).toBeNull();
  });
});
