// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App";
import appSource from "./App.tsx?raw";

vi.mock("./pages/MapPage", () => ({ MapPage: () => <div>map-route-loaded</div> }));

describe("lazy route loading", () => {
  it("loads the map route through a lazy import", async () => {
    render(
      <MemoryRouter initialEntries={["/map"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText("map-route-loaded")).toBeTruthy();
  });

  it("does not statically import MapPage", () => {
    expect(appSource).not.toContain('import { MapPage } from "./pages/MapPage"');
  });
});
