// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VehiclesData } from "../data/types";
import { VehiclesTab } from "./VehiclesTab";

const dataMock = vi.hoisted(() => ({
  useAsync: vi.fn(),
  loadVehicles: vi.fn(),
}));

vi.mock("../lib/data", () => dataMock);

const fixture: VehiclesData = {
  types: ["超跑", "跑车", "轿跑", "肌肉车", "越野"],
  typeGroups: [
    { label: "乘用与越野", types: ["超跑", "跑车", "轿跑", "肌肉车", "越野"] },
  ],
  collectionTypes: [
    { id: "all", label: "全部" },
    { id: "rare", label: "稀有" },
    { id: "limited", label: "限定" },
    { id: "easter_egg", label: "彩蛋" },
    { id: "gang", label: "帮派据点" },
    { id: "street", label: "普通车" },
  ],
  vehicles: [
    {
      id: "gold-rope-infernus",
      en: "Gold Rope Infernus",
      zh: "金线炼狱魔",
      cat: "rare",
      base: "'96 Pegassi Infernus",
      types: ["超跑"],
      pic: "gold-rope-infernus.webp",
      sell_range: [9200, 17160],
      reg: [34750],
      chan: "出售",
      tracker: "高级追踪器",
      quotes: [
        {
          p: "Reddit",
          t: "这辆车没有追踪器，可以直接登记。",
          u: "https://example.com/quote",
        },
      ],
    },
    {
      id: "offroad-car",
      en: "Offroad Car",
      zh: "越野车",
      cat: "street",
      types: ["越野"],
      pic: "offroad.webp",
    },
  ],
};

function stubBrowserApis() {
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
}

function renderTab() {
  return render(
    <MemoryRouter>
      <VehiclesTab places={null} />
    </MemoryRouter>,
  );
}

function clickCard(container: HTMLElement, title: string) {
  const grid = container.querySelector(".vehicle-grid") as HTMLElement;
  fireEvent.click(within(grid).getByText(title));
}

beforeEach(() => {
  sessionStorage.clear();
  stubBrowserApis();
  dataMock.useAsync.mockReturnValue({ data: fixture, loading: false, error: false, retry: vi.fn() });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("VehiclesTab detail", () => {
  it("renders the spec-named 报价 data for the open vehicle", () => {
    const { container } = renderTab();

    clickCard(container, "金纹炼狱魔");

    const detail = container.querySelector(".vehicle-detail") as HTMLElement;
    expect(detail).toBeTruthy();
    const panel = within(detail);
    expect(panel.getByRole("heading", { name: "报价" })).toBeTruthy();
    expect(panel.getByText("出售价")).toBeTruthy();
    expect(panel.getByText("$9,200 - $17,160")).toBeTruthy();
    expect(panel.getByText("登记价")).toBeTruthy();
    expect(panel.getByText("$34,750")).toBeTruthy();
    expect(panel.getByText("渠道")).toBeTruthy();
    expect(panel.getByText("出售")).toBeTruthy();
    expect(panel.getByText("追踪器")).toBeTruthy();
    expect(panel.getByText("高级追踪器")).toBeTruthy();
  });

  it("omits the 报价 section when the vehicle has no quote data", () => {
    const { container } = renderTab();

    clickCard(container, "越野车");

    const detail = container.querySelector(".vehicle-detail") as HTMLElement;
    expect(within(detail).queryByRole("heading", { name: "报价" })).toBeNull();
  });

  it("renders structured source quotes as text with their source link", () => {
    const { container } = renderTab();

    clickCard(container, "金纹炼狱魔");

    const detail = container.querySelector(".vehicle-detail") as HTMLElement;
    const panel = within(detail);
    expect(panel.getByRole("heading", { name: "引述" })).toBeTruthy();
    expect(panel.getByText("这辆车没有追踪器，可以直接登记。")).toBeTruthy();
    const link = panel.getByRole("link", { name: "Reddit" });
    expect(link.getAttribute("href")).toBe("https://example.com/quote");
  });
});

describe("VehiclesTab collapsed type chips", () => {
  it("appends the selected type outside the first three so the active chip stays rendered", () => {
    const { container } = renderTab();

    fireEvent.click(screen.getByRole("button", { name: "展开分类" }));
    const offroadChip = screen
      .getAllByRole("button", { name: "越野" })
      .find((button) => button.className.includes("chip"));
    fireEvent.click(offroadChip!);

    const collapsedRow = container.querySelector(".vehicle-type-row") as HTMLElement;
    const chips = within(collapsedRow).getAllByRole("button");
    expect(chips.map((chip) => chip.textContent)).toEqual(["全部", "超跑", "跑车", "轿跑", "越野", "展开分类"]);

    const active = within(collapsedRow).getByRole("button", { name: "越野" });
    expect(active.getAttribute("aria-pressed")).toBe("true");
    expect(active.className).toContain("on");

    const listNames = Array.from(container.querySelectorAll(".vehicle-card .card-name")).map(
      (node) => node.textContent,
    );
    expect(listNames).toEqual(["越野车"]);
  });
});

describe("VehiclesTab source attribution", () => {
  it("links the quiet footer attribution to the source site with safe external-link handling", () => {
    const { container } = renderTab();

    const footer = container.querySelector(".vehicle-source") as HTMLElement;
    expect(footer).toBeTruthy();
    const link = within(footer).getByRole("link", { name: "罪城车库" });
    expect(link.getAttribute("href")).toBe("https://vice-atlas-c9b.pages.dev/cars/");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });
});
