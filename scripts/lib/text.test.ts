import { describe, expect, it } from "vitest";
import { buildTextDict, joaat } from "./text.ts";

describe("joaat", () => {
  it("hashes case-insensitively to 8 hex digits", () => {
    expect(joaat("PROG_GANGS_KING_BREED")).toBe("3aac6da8");
    expect(joaat("prog_gangs_king_breed")).toBe("3aac6da8");
    expect(joaat("")).toBe("00000000");
  });
});

describe("text dictionary", () => {
  const dict = buildTextDict(
    [
      ["h1", "Beach"],
      ["h2", "Mall"],
      ["h3", "Mall"],
      ["h4", "Harbor"],
      ["h5", " Harbor "],
      ["h6", "Same"],
      ["h7", "Same"],
      ["h8", "  "],
      [joaat("LABEL_ONE"), "unused"],
    ],
    [
      ["h1", "海滩"],
      ["h2", "商场"],
      ["h3", "购物中心"],
      ["h4", "Harbor"],
      ["h5", "港口"],
      ["h6", "相同"],
      ["h7", "相同"],
      [joaat("LABEL_ONE"), "标签一"],
      [joaat("LABEL_TWO"), "标签二甲"],
      [joaat("LABEL_TWO"), "标签二乙"],
    ],
  );

  it("returns the single distinct translation", () => {
    expect(dict.enToZh("Beach")).toBe("海滩");
    expect(dict.enToZh(" Beach ")).toBe("海滩");
    expect(dict.enToZh("Same")).toBe("相同");
  });

  it("is null for unknown, empty or ambiguous text", () => {
    expect(dict.enToZh("Nowhere")).toBeNull();
    expect(dict.enToZh("")).toBeNull();
    expect(dict.enToZh(null)).toBeNull();
    expect(dict.enToZh("Mall")).toBeNull();
  });

  it("discards the untranslated duplicate", () => {
    expect(dict.enToZh("Harbor")).toBe("港口");
  });

  it("looks labels up by hash and rejects ambiguous ones", () => {
    expect(dict.zhByLabel("LABEL_ONE")).toBe("标签一");
    expect(dict.zhByLabel("LABEL_TWO")).toBeNull();
    expect(dict.zhByLabel("MISSING")).toBeNull();
    expect(dict.zhByLabel(undefined)).toBeNull();
  });
});
