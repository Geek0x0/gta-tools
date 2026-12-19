import { describe, expect, it } from "vitest";
import { clearTarget, isClear } from "./cardInset";

const mobile = { size: { x: 320, y: 568 }, top: 90, card: { left: 0, right: 320, top: 236 } };

describe("cardInset", () => {
  it("centres when the centre is clear (no card)", () => {
    expect(clearTarget({ ...mobile, card: null })).toEqual({ x: 160, y: 284 });
  });
  it("moves into the band above a covering card", () => {
    expect(clearTarget(mobile)).toEqual({ x: 160, y: 163 });
  });
  it("keeps the centre on desktop when the card is off to the side", () => {
    const o = { size: { x: 1100, y: 800 }, top: 60, card: { left: 12, right: 372, top: 400 } };
    expect(clearTarget(o)).toEqual({ x: 550, y: 400 });
  });
  it("treats covered, under-bar and off-screen points as not clear", () => {
    expect(isClear({ x: 160, y: 255 }, mobile)).toBe(false);
    expect(isClear({ x: 160, y: 95 }, mobile)).toBe(false);
    expect(isClear({ x: -5, y: 150 }, mobile)).toBe(false);
    expect(isClear({ x: 160, y: 160 }, mobile)).toBe(true);
  });
});
