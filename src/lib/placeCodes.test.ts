import { describe, expect, it } from "vitest";
import type { PlacePoint } from "../data/types";
import { codesForPoint } from "./placeCodes";

const p = (c: string, d?: string, code?: string): PlacePoint => ({ k: "p", c, n: "p", x: 0, y: 0, s: "gtavimap", d, code });

describe("codesForPoint", () => {
  it("returns point.code before parsing the description", () => expect(codesForPoint(p("native_keypad_safes", "123 456", "789"))).toEqual(["789"]));
  it("returns codes for code and candidates safes only", () => {
    expect(codesForPoint(p("native_keypad_safes", "Code 123"))).toEqual(["123"]);
    expect(codesForPoint(p("native_keypad_safes", "123 or 456"))).toEqual(["123", "456"]);
  });
  it("returns [] for game-set and unset safes", () => {
    expect(codesForPoint(p("native_keypad_safes", "密码由游戏设定"))).toEqual([]);
    expect(codesForPoint(p("native_keypad_safes", "未设置密码"))).toEqual([]);
  });
});
