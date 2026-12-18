// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

vi.mock("./pages/MapPage", () => ({ MapPage: () => <div>map-route-loaded</div> }));

const SEARCH_INDEX = {
  version: 1,
  snapshot: "2026-12-16",
  docs: [["v", "女妖", "Banshee", "载具", "/catalog/vehicles?item=v1", ""]],
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (String(url).includes("search-index")) {
        return { ok: true, json: async () => SEARCH_INDEX } as Response;
      }
      return { ok: true, json: async () => ({ snapshot: "2026-12-16", trackable: {}, ownable: [] }) } as Response;
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("App global search entry", () => {
  it("renders a nav search trigger that opens the palette dialog", async () => {
    render(
      <MemoryRouter initialEntries={["/map"]}>
        <App />
      </MemoryRouter>,
    );

    const trigger = await screen.findByRole("button", { name: "全局搜索" });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(trigger);

    expect(await screen.findByRole("dialog")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("map-route-loaded")).toBeTruthy());
  });
});
