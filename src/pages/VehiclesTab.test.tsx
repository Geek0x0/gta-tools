import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VehiclesData } from "../data/types";
import { VehiclesTab } from "./VehiclesTab";

const dataMock = vi.hoisted(() => ({
  useAsync: vi.fn(),
  loadVehicles: vi.fn(),
}));

vi.mock("../lib/data", () => dataMock);

const fixture: VehiclesData = {
  types: ["超跑", "跑车"],
  typeGroups: [{ label: "乘用与越野", types: ["超跑", "跑车"] }],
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
      id: "base-car",
      en: "Base Car",
      zh: "Base Car",
      cat: "street",
      alsoBase: false,
      types: ["超跑"],
      pic: "base.webp",
    },
    {
      id: "rare-variant",
      en: "Rare Variant",
      zh: "Rare Variant",
      cat: "rare",
      base: "Base Car",
      alsoBase: true,
      types: ["超跑"],
      pic: "rare.webp",
    },
    {
      id: "limited-car",
      en: "Limited Car",
      zh: "Limited Car",
      cat: "limited",
      types: ["跑车"],
      pic: "limited.webp",
    },
  ],
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("VehiclesTab", () => {
  it("renders the vice atlas catalog controls and cards", () => {
    dataMock.useAsync.mockReturnValue({ data: fixture, loading: false, error: false, retry: vi.fn() });

    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(VehiclesTab, { places: null })),
    );

    expect(dataMock.useAsync).toHaveBeenCalledWith(dataMock.loadVehicles);
    expect(html).toContain("车辆图鉴");
    expect(html).toContain("合并特别版");
    expect(html).toContain('placeholder="搜车名、现实原型、车型、地点或获取条件"');
    expect(html).toContain("收录类型");
    expect(html).toContain('全部<span class="num chip-count">3</span>');
    expect(html).toContain('稀有<span class="num chip-count">1</span>');
    expect(html).toContain('限定<span class="num chip-count">1</span>');
    expect(html).toContain('普通车<span class="num chip-count">2</span>');
    expect(html).toContain("展开分类");
    expect(html).toContain("Base Car");
    expect(html).toContain("Rare Variant");
  });
});
