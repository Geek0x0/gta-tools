// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

let mod: typeof import("./useBackClose");
beforeEach(async () => {
  vi.resetModules(); // module-level stack/skip state must not leak between tests
  mod = await import("./useBackClose");
});
afterEach(() => vi.restoreAllMocks());

test("pushes one entry while open and pops it when closed otherwise", () => {
  vi.useFakeTimers();
  const back = vi.spyOn(history, "back").mockImplementation(() => undefined);
  const start = history.length;
  const { rerender } = renderHook(({ open }) => mod.useBackClose(open, () => undefined), { initialProps: { open: true } });
  vi.advanceTimersByTime(1);
  expect(history.length).toBe(start + 1);
  expect(mod.overlayOnTop()).toBe(true);
  rerender({ open: false });
  expect(back).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});

test("popstate closes the overlay once", () => {
  vi.useFakeTimers();
  const onClose = vi.fn();
  renderHook(() => mod.useBackClose(true, onClose));
  vi.advanceTimersByTime(1);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.dispatchEvent(new PopStateEvent("popstate"));
  expect(onClose).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});
