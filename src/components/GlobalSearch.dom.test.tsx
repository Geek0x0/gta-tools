// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchIndexData } from "../data/types";
import { GlobalSearch } from "./GlobalSearch";

const loader = vi.hoisted(() => ({ impl: null as null | (() => Promise<SearchIndexData>) }));

vi.mock("../lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/data")>();
  return {
    ...actual,
    loadSearchIndex: () => (loader.impl ? loader.impl() : actual.loadSearchIndex()),
  };
});

const INDEX: SearchIndexData = {
  version: 1,
  snapshot: "2026-12-16",
  docs: [
    ["v", "女妖", "Banshee", "载具", "/catalog/vehicles?item=v1", "Banshee 900R"],
    ["x", "无限生命", "Invincible", "作弊码", "/guide/cheats#cheat-c1", ""],
  ],
};

const jsonResponse = (body: unknown) => ({ ok: true, json: async () => body }) as Response;

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location">
      {location.pathname}
      {location.search}
      {location.hash}
    </div>
  );
}

function renderPalette() {
  return render(
    <MemoryRouter initialEntries={["/map"]}>
      <GlobalSearch />
      <LocationProbe />
    </MemoryRouter>,
  );
}

function mockFetch() {
  const fetchMock = vi.fn(async () => jsonResponse(INDEX));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function openPalette() {
  fireEvent.click(screen.getByRole("button", { name: "全局搜索" }));
  return screen.findByRole("dialog");
}

function typeQuery(value: string) {
  fireEvent.change(screen.getByRole("combobox"), { target: { value } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  loader.impl = null;
});

describe("GlobalSearch", () => {
  it("does not load the search index until the palette opens", async () => {
    const fetchMock = mockFetch();
    renderPalette();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();

    const dialog = await openPalette();
    expect(dialog).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/data/search-index.json", expect.anything());
  });

  it("shows a loading state while the index request is pending", async () => {
    loader.impl = () => new Promise<SearchIndexData>(() => {});
    renderPalette();
    await openPalette();
    expect(screen.getByRole("status").textContent).toContain("加载");
  });

  it("filters by CJK name and navigates to the result route on click", async () => {
    mockFetch();
    renderPalette();
    await openPalette();

    typeQuery("女妖");
    const option = await screen.findByRole("option", { name: /女妖/ });
    fireEvent.click(option);

    expect(screen.getByTestId("location").textContent).toBe("/catalog/vehicles?item=v1");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders duplicate rows once with a count", async () => {
    loader.impl = async () => ({
      version: 1,
      snapshot: "x",
      docs: [
        ["p", "车辆起火", "Burning Car", "事故", "/map?a=1", ""],
        ["p", "车辆起火", "Burning Car", "事故", "/map?a=2", ""],
      ],
    });
    renderPalette();
    await openPalette();
    typeQuery("车");
    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0].textContent).toContain("×2");
    fireEvent.click(options[0]);
    expect(screen.getByTestId("location").textContent).toBe("/map?a=1");
  });

  it("opens with Ctrl+K and navigates with ArrowDown plus Enter", async () => {
    mockFetch();
    renderPalette();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByRole("dialog")).toBeTruthy();

    typeQuery("女妖");
    await screen.findByRole("option", { name: /女妖/ });
    const input = screen.getByRole("combobox");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByTestId("location").textContent).toBe("/catalog/vehicles?item=v1");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("tracks the active option with aria-activedescendant", async () => {
    mockFetch();
    renderPalette();
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await screen.findByRole("dialog");

    typeQuery("e");
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(2));
    await act(async () => {});
    const input = screen.getByRole("combobox");
    expect(input.getAttribute("aria-activedescendant")).toBe("global-search-option-0");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe("global-search-option-1");

    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.getAttribute("aria-activedescendant")).toBe("global-search-option-0");
  });

  it("closes on Escape, restores focus to the trigger and unlocks body scroll", async () => {
    mockFetch();
    renderPalette();
    const trigger = screen.getByRole("button", { name: "全局搜索" });
    trigger.focus();
    fireEvent.click(trigger);
    await screen.findByRole("dialog");
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).toBe("");
  });

  it("cycles Tab focus inside the dialog and wraps at both ends", async () => {
    mockFetch();
    renderPalette();
    await openPalette();
    const input = screen.getByRole("combobox");
    const closeButton = screen.getByRole("button", { name: "关闭搜索" });
    const lastQuickLink = await screen.findByRole("button", { name: "作弊码" });
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(input, { key: "Tab" });
    expect(document.activeElement).toBe(closeButton);

    fireEvent.keyDown(closeButton, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(input);

    lastQuickLink.focus();
    fireEvent.keyDown(lastQuickLink, { key: "Tab" });
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(input, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastQuickLink);
  });

  it("moves focus from the bare panel with a single Tab step", async () => {
    mockFetch();
    renderPalette();
    const dialog = await openPalette();
    const input = screen.getByRole("combobox");
    const lastQuickLink = await screen.findByRole("button", { name: "作弊码" });

    dialog.focus();
    expect(document.activeElement).toBe(dialog);
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(input);

    dialog.focus();
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastQuickLink);
  });

  it("shows quick links for an empty query and navigates from them", async () => {
    mockFetch();
    renderPalette();
    await openPalette();

    expect(screen.getByRole("button", { name: "地图" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "收集" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "图鉴" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "攻略" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "作弊码" }));

    expect(screen.getByTestId("location").textContent).toBe("/guide/cheats");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the result count through aria-live and the empty message when nothing matches", async () => {
    mockFetch();
    renderPalette();
    await openPalette();

    typeQuery("女妖");
    await screen.findByRole("option", { name: /女妖/ });
    expect(screen.getByText(/条结果/).getAttribute("aria-live")).toBe("polite");

    typeQuery("不存在的条目");
    expect(await screen.findByText("没有找到相关条目")).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/条结果/).textContent).toContain("0 条结果"));
  });

  it("shows the error state with retry while keeping quick links", async () => {
    const loadMock = vi
      .fn<() => Promise<SearchIndexData>>()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(INDEX);
    loader.impl = loadMock;
    renderPalette();
    await openPalette();

    expect(await screen.findByText("数据加载失败")).toBeTruthy();
    expect(screen.getByRole("button", { name: "地图" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    await waitFor(() => expect(loadMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText("数据加载失败")).toBeNull());
  });
});
