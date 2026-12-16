import { describe, expect, it } from "vitest";
import { navStateKey, readNavState, writeNavState } from "./navState";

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
