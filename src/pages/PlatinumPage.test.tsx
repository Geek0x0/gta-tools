// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reset } from "../lib/store";
import { PlatinumPage } from "./PlatinumPage";

const PLACES_JSON = readFileSync(`${process.cwd()}/public/data/places.json`, "utf8");

beforeEach(() => {
  localStorage.clear();
  reset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (String(url).includes("places.json")) {
        return { ok: true, json: async () => JSON.parse(PLACES_JSON) } as Response;
      }
      return { ok: false, status: 404, json: async () => ({}) } as Response;
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("renders 35 rows in three groups and a 0/35 hero", async () => {
  render(<MemoryRouter><PlatinumPage /></MemoryRouter>);
  expect(await screen.findByRole("heading", { name: /白金/ })).toBeTruthy();
  expect(screen.getAllByTestId("platinum-row")).toHaveLength(35);
  expect(screen.getByText("0/35")).toBeTruthy();
  for (const label of ["剧情与任务", "探索与活动", "发现"]) expect(screen.getByText(label)).toBeTruthy();
  const moneyRow = screen.getByLabelText("销赃：毒品手动进度").closest('[data-testid="platinum-row"]')!;
  expect(moneyRow.textContent).toContain("$0 / $100,000");
  const stuntsRow = screen.getByLabelText("飞车特技手动进度").closest('[data-testid="platinum-row"]')!;
  expect(stuntsRow.querySelector(".platinum-count")!.textContent).toBe("0/300");
  expect(stuntsRow.textContent).not.toContain("自动 0/300");
});

it("shows overall percent, the reference note, and auto-row presentation", async () => {
  render(<MemoryRouter><PlatinumPage /></MemoryRouter>);
  await screen.findByRole("heading", { name: /白金/ });
  expect(screen.getByTestId("platinum-percent").textContent).toContain("0%");
  expect(screen.getByText(/自动统计为参考/)).toBeTruthy();

  const stuntsInput = screen.getByLabelText("飞车特技手动进度");
  const stuntsRow = stuntsInput.closest('[data-testid="platinum-row"]')!;
  expect(stuntsRow.querySelector(".platinum-count")!.textContent).toBe("0/300");
  expect(stuntsRow.textContent).not.toContain("自动 0/300");
  const details = stuntsInput.closest("details");
  expect(details).toBeTruthy();
  expect((details as HTMLDetailsElement).open).toBe(false);

  const moneyInput = screen.getByLabelText("销赃：毒品手动进度");
  expect(moneyInput.closest("details")).toBeNull();

  fireEvent.change(stuntsInput, { target: { value: "2" } });
  await waitFor(() => {
    const row = screen.getByLabelText("飞车特技手动进度").closest('[data-testid="platinum-row"]')!;
    expect(row.textContent).toContain("当前 2/300");
  });

  fireEvent.change(stuntsInput, { target: { value: "300" } });
  expect(await screen.findByText("1/35")).toBeTruthy();
});

it("manual entry completes a row and updates the hero", async () => {
  render(<MemoryRouter><PlatinumPage /></MemoryRouter>);
  const input = await screen.findByLabelText("剧情通关手动进度");
  fireEvent.change(input, { target: { value: "1" } });
  expect(await screen.findByText("1/35")).toBeTruthy();
  expect((screen.getByLabelText("剧情通关手动进度") as HTMLInputElement).value).toBe("1");
  expect(JSON.parse(localStorage.getItem("gta-tools:v1")!).platinumManual.story).toBe(1);
  expect(screen.getByTestId("platinum-percent").textContent).toContain("3%");
});
