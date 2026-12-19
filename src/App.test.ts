import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { reset, toggleFound } from "./lib/store";

const dataMock = vi.hoisted(() => ({
  useAsync: vi.fn(),
}));

vi.mock("./lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./lib/data")>();
  return { ...actual, useAsync: dataMock.useAsync };
});

vi.mock("./pages/MapPage", () => ({ MapPage: () => null }));

beforeEach(() => {
  dataMock.useAsync.mockReturnValue({ data: null, error: false, loading: false, retry: vi.fn() });
});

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

describe("mobile progress entry", () => {
  it("renders a link to /more with the total progress and accessible label", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
    });
    reset();
    toggleFound("f0");
    dataMock.useAsync.mockImplementation((loader: unknown) =>
      loader === null
        ? { data: null, error: false, loading: false, retry: vi.fn() }
        : {
            data: {
              snapshot: "2026-12-16",
              trackable: { a: ["f0", "f1"] },
              ownable: [],
            },
            error: false,
            loading: false,
            retry: vi.fn(),
          },
    );

    const html = renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: ["/more"] }, createElement(App)),
    );
    expect(html).toContain('class="mobile-progress"');
    expect(html).toContain('href="/more"');
    expect(html).toContain('aria-label="查看总进度"');
    expect(html).toContain("50%");
    expect(html).toContain("已找到 1/2");
  });
});
