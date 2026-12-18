// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { GuideVehiclesPage } from "./GuideVehiclesPage";
import type { VehiclesData } from "../data/types";

const { loadVehiclesMock } = vi.hoisted(() => ({ loadVehiclesMock: vi.fn() }));
vi.mock("../lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/data")>();
  return { ...actual, loadVehicles: loadVehiclesMock };
});

const realVehicles = readFileSync(resolve(process.cwd(), "public/data/vehicles.json"), "utf8");
const fixture = [
  { id: "tip-car", zh: "通风口轿车", en: "Vent Car", cat: "rare", findTip: { title: "从通风口进入", steps: ["检查入口"] } },
  { id: "street-car", zh: "街头轿车", en: "Street Car", cat: "street", rec: "街头可找到" },
  { id: "rare-car", zh: "稀有轿车", en: "Rare Car", cat: "rare", rec: "特殊地点" },
];

function vehiclesPayload(vehicles: unknown[]) {
  return JSON.stringify({ vehicles });
}

function stubVehicles(payload: string) {
  loadVehiclesMock.mockResolvedValue(JSON.parse(payload) as VehiclesData);
}

beforeEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
});

it("renders real vehicle totals and the initial 60 rows", async () => {
  stubVehicles(realVehicles);
  render(<MemoryRouter><GuideVehiclesPage /></MemoryRouter>);

  expect(await screen.findByRole("heading", { name: "车辆获取指南" })).toBeTruthy();
  expect(screen.getByText("594 辆车 · 获取方式与位置")).toBeTruthy();
  for (const label of ["街头 276", "稀有 212", "限定 41", "帮派 21", "彩蛋 44"]) {
    expect(screen.getByRole("button", { name: label })).toBeTruthy();
  }
  expect(screen.getAllByTestId("vehicle-guide-row")).toHaveLength(60);
  expect(screen.getByText("显示 60 / 594")).toBeTruthy();
});

it("filters fixture vehicles by group and findTip search, and links to catalog", async () => {
  stubVehicles(vehiclesPayload(fixture));
  render(<MemoryRouter><GuideVehiclesPage /></MemoryRouter>);

  const search = await screen.findByPlaceholderText("搜车名、获取方式或地点");
  fireEvent.click(screen.getByRole("button", { name: "稀有 2" }));
  expect(screen.getAllByTestId("vehicle-guide-row")).toHaveLength(2);
  expect(screen.getByText("显示 2 / 3")).toBeTruthy();
  fireEvent.change(search, { target: { value: "通风口" } });

  const rows = screen.getAllByTestId("vehicle-guide-row");
  expect(rows).toHaveLength(1);
  expect(screen.getByText("显示 1 / 3")).toBeTruthy();
  expect(rows[0].textContent).toContain("从通风口进入");
  expect(rows[0].getAttribute("href")).toBe("/catalog/vehicles?item=tip-car");
});

it("shows empty state and load-more for fixture results", async () => {
  stubVehicles(vehiclesPayload(fixture));
  render(<MemoryRouter><GuideVehiclesPage /></MemoryRouter>);

  const search = await screen.findByPlaceholderText("搜车名、获取方式或地点");
  fireEvent.change(search, { target: { value: "无此车辆" } });
  expect(screen.getByText((text) => text.startsWith("没有符合条件的车辆"))).toBeTruthy();

  fireEvent.change(search, { target: { value: "" } });
  expect(await screen.findAllByTestId("vehicle-guide-row")).toHaveLength(3);
  expect(screen.queryByRole("button", { name: "加载更多" })).toBeNull();
});

it("loads the next page of fixture results", async () => {
  const manyVehicles = Array.from({ length: 61 }, (_, index) => ({
    id: `fixture-${index}`,
    zh: `测试车辆${index}`,
    en: `Test Vehicle ${index}`,
    cat: "street",
    rec: "测试地点",
  }));
  stubVehicles(vehiclesPayload(manyVehicles));
  render(<MemoryRouter><GuideVehiclesPage /></MemoryRouter>);

  expect(await screen.findAllByTestId("vehicle-guide-row")).toHaveLength(60);
  fireEvent.click(screen.getByRole("button", { name: "加载更多" }));
  expect(await screen.findAllByTestId("vehicle-guide-row")).toHaveLength(61);
  expect(screen.queryByRole("button", { name: "加载更多" })).toBeNull();
});
