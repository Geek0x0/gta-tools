import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary";

function Throws(): never { throw new Error("render failure"); }

describe("ErrorBoundary", () => {
  it("renders the fallback when a child throws", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<ErrorBoundary><Throws /></ErrorBoundary>);
    expect(screen.getByRole("alert").textContent).toContain("页面发生错误");
    spy.mockRestore();
  });

  it("reloads the page from the fallback button", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    render(<ErrorBoundary><Throws /></ErrorBoundary>);
    fireEvent.click(screen.getByRole("button", { name: "刷新页面" }));
    expect(reload).toHaveBeenCalledOnce();
    spy.mockRestore();
    vi.unstubAllGlobals();
  });
});
