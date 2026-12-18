// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WeaponsData } from "../data/types";
import { WeaponsTab } from "./CatalogTabs";

const dataMock = vi.hoisted(() => ({
  loadWeapons: vi.fn(),
}));

vi.mock("../lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/data")>();
  return { ...actual, loadWeapons: dataMock.loadWeapons };
});

const weapons: WeaponsData = {
  weapons: [
    {
      id: "w-buy",
      en: "Pistol",
      zh: "手枪",
      desc: "可靠的手枪",
      g: "handguns",
      r: null,
      acq: {
        kind: "buy",
        price: 550,
        priceNote: "特价",
        unlock: "无",
        whereZh: "Ammu-Nation / Sidearms（Pistols 货架）有售。",
        sources: ["game:shop_items"],
        confidence: "game",
        missable: true,
      },
    },
    {
      id: "w-found",
      en: "Unique Pistol",
      zh: "独特手枪",
      desc: "章节限定",
      g: "handguns",
      r: null,
      acq: {
        kind: "found",
        price: null,
        unlock: "第3章「Safe Word」",
        whereZh: "第3章练习保险箱。",
        sources: ["https://www.powerpyx.com/gta-6-all-weapon-variants-locations/"],
        confidence: "single",
      },
    },
    {
      id: "w-plain",
      en: "Plain Pistol",
      zh: "普通手枪",
      desc: "没有获取数据",
      g: "handguns",
      r: null,
    },
  ],
  equipment: [],
};

function renderWeapon(id: string) {
  return render(
    <MemoryRouter initialEntries={[`/catalog/weapons?item=${id}`]}>
      <WeaponsTab />
    </MemoryRouter>,
  );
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
  dataMock.loadWeapons.mockResolvedValue(weapons);
});

afterEach(() => {
  // Unmount before removing the globals the components use on mount; otherwise a
  // late passive effect can see an undefined ResizeObserver.
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("weapon acquisition block", () => {
  it("shows price, missable badge, shop label and facts for a purchasable weapon", async () => {
    renderWeapon("w-buy");

    expect(await screen.findByText("获取方式")).toBeTruthy();
    expect(screen.getByText("购买")).toBeTruthy();
    expect(screen.getByText("$550")).toBeTruthy();
    expect(screen.getByText(/特价/)).toBeTruthy();
    expect(screen.getByText("可错过")).toBeTruthy();
    expect(screen.getByText("解锁")).toBeTruthy();
    expect(screen.getByText("位置")).toBeTruthy();
    expect(screen.getByText(/Ammu-Nation/)).toBeTruthy();
    expect(screen.queryByText("单一来源")).toBeNull();

    const shopLabel = screen.getByText("游戏商店数据");
    expect(shopLabel.closest("a")).toBeNull();
  });

  it("shows a missing price, single-source hint and safe external link", async () => {
    renderWeapon("w-found");

    expect(await screen.findByText("获取方式")).toBeTruthy();
    expect(screen.getByText("拾取")).toBeTruthy();
    expect(screen.getByText("无公开售价")).toBeTruthy();
    expect(screen.getByText("单一来源")).toBeTruthy();
    expect(screen.queryByText("可错过")).toBeNull();
    expect(screen.queryByText("游戏商店数据")).toBeNull();

    const link = screen.getByRole("link", { name: "来源" });
    expect(link.getAttribute("href")).toBe("https://www.powerpyx.com/gta-6-all-weapon-variants-locations/");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noreferrer");
  });

  it("renders no acquisition block and does not crash when acq is absent", async () => {
    const { container } = renderWeapon("w-plain");

    await waitFor(() => expect(container.querySelector(".detail-title")?.textContent).toBe("普通手枪"));
    expect(screen.queryByText("获取方式")).toBeNull();
    expect(screen.queryByText("无公开售价")).toBeNull();
  });
});