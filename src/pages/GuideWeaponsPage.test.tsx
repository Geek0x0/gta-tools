// @vitest-environment jsdom
/// <reference types="node" />
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuideWeaponsPage } from "./GuideWeaponsPage";

// import.meta.url is an http URL under jsdom, so resolve from the repo root.
const weaponsJson = readFileSync(resolve(process.cwd(), "public/data/weapons.json"), "utf8");

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/guide/weapons"]}>
      <GuideWeaponsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => JSON.parse(weaponsJson),
    })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("guide weapons page", () => {
  it("renders all 192 weapons with links", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "武器获取攻略" })).toBeTruthy();
    expect(screen.getByText("192 把武器 · 价格、解锁与位置")).toBeTruthy();
    expect(screen.getAllByTestId("guide-weapon-row")).toHaveLength(192);
    expect(screen.getAllByRole("link").some((a) => (a.getAttribute("href") ?? "").startsWith("/catalog/weapons?item="))).toBe(true);
  });

  it("filters by kind and search, and shows empty state", async () => {
    renderPage();
    await screen.findAllByTestId("guide-weapon-row");
    fireEvent.click(screen.getByRole("button", { name: "基础" }));
    expect(screen.getAllByTestId("guide-weapon-row").length).toBeLessThan(192);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzz-no-match" } });
    expect(screen.getByText("没有匹配的武器")).toBeTruthy();
  });
});