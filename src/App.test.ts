import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { reset } from "./lib/store";

vi.mock("./pages/MapPage", () => ({ MapPage: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("global storage warning", () => {
  it("shows an alert after a failed write and clears it after a successful write", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(reset()).toBe(false);

    const failed = renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: ["/more"] }, createElement(App)),
    );
    expect(failed).toContain('role="alert"');
    expect(failed).toContain("进度仅保存在当前页面，刷新会丢失");

    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
    });
    expect(reset()).toBe(true);

    const recovered = renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: ["/more"] }, createElement(App)),
    );
    expect(recovered).not.toContain("进度仅保存在当前页面，刷新会丢失");
  });
});
