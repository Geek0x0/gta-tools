import { afterEach, describe, expect, it, vi } from "vitest";
import { getSessionStorage, navStateKey, readNavState, writeNavState } from "./navState";

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe("navState helpers", () => {
  it("builds a key from the location key and the name", () => {
    expect(navStateKey("abc", "color")).toBe("abc:color");
  });

  it("round-trips JSON values and falls back to the initial value", () => {
    const s = memory();
    expect(readNavState(s, "k", 5)).toBe(5);
    writeNavState(s, "k", { a: [1, 2] });
    expect(readNavState(s, "k", null)).toEqual({ a: [1, 2] });
  });

  it("ignores corrupt values and failing storage", () => {
    const s = memory();
    s.setItem("k", "{oops");
    expect(readNavState(s, "k", "fallback")).toBe("fallback");
    expect(() => writeNavState({ setItem: () => { throw new Error("full"); } }, "k", 1)).not.toThrow();
  });
});

describe("blocked site storage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns null storage and falls back when reading the property throws", () => {
    vi.stubGlobal("window", {});
    Object.defineProperty(globalThis, "sessionStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError");
      },
    });
    try {
      expect(getSessionStorage()).toBeNull();
      expect(readNavState(getSessionStorage(), "k", 7)).toBe(7);
      expect(() => writeNavState(getSessionStorage(), "k", 1)).not.toThrow();
    } finally {
      delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
    }
  });
});
