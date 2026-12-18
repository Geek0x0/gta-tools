import { describe, expect, it } from "vitest";
import type { WeaponAcquisition } from "../data/types";
import { ACQ_KIND_LABELS, formatWeaponPrice, formatWeaponSource } from "./weaponAcq";

describe("ACQ_KIND_LABELS", () => {
  it("maps every acquisition kind to its Chinese label", () => {
    const expected: Record<WeaponAcquisition["kind"], string> = {
      buy: "购买",
      found: "拾取",
      taken: "夺取",
      base: "基础",
      gift: "赠送",
      mission: "任务",
    };
    expect(ACQ_KIND_LABELS).toEqual(expected);
  });
});

describe("formatWeaponPrice", () => {
  it("formats a known price with a dollar sign and en-US grouping", () => {
    expect(formatWeaponPrice(550)).toBe("$550");
    expect(formatWeaponPrice(1500)).toBe("$1,500");
    expect(formatWeaponPrice(0)).toBe("$0");
  });

  it("labels a missing price instead of inventing one", () => {
    expect(formatWeaponPrice(null)).toBe("无公开售价");
  });
});

describe("formatWeaponSource", () => {
  it("uses the first https URL as the primary source link", () => {
    expect(formatWeaponSource(["https://example.com/a", "https://example.com/b"])).toEqual({
      href: "https://example.com/a",
      label: "来源",
    });
  });

  it("prefers an https URL over the shop token when both exist", () => {
    expect(formatWeaponSource(["game:shop_items", "https://example.com/a"])).toEqual({
      href: "https://example.com/a",
      label: "来源",
    });
  });

  it("renders the shop token as a text label, never as a link", () => {
    expect(formatWeaponSource(["game:shop_items"])).toEqual({ label: "游戏商店数据" });
  });

  it("returns an empty label when there is nothing to cite", () => {
    expect(formatWeaponSource([])).toEqual({ label: "" });
    expect(formatWeaponSource(["game:other_items"])).toEqual({ label: "" });
  });
});