// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { ErrorState, LoadingState } from "./AsyncState";

describe("AsyncState DOM", () => {
  it("renders loading status and invokes retry", () => {
    const retry = vi.fn();
    const { rerender } = render(createElement(LoadingState));
    expect(screen.getByRole("status")).toBeTruthy();
    rerender(createElement(ErrorState, { onRetry: retry }));
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
