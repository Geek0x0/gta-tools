import { describe, expect, it } from "vitest";
import { variantLabels } from "./tattoo";

describe("variantLabels", () => {
  const zh = { Outline: "线稿", Shaded: "阴影" };

  it("keeps unique labels plain", () => {
    expect(variantLabels(["Outline", "Shaded"], zh)).toEqual(["线稿", "阴影"]);
    expect(variantLabels([null], zh)).toEqual(["标准"]);
  });

  it("numbers repeated labels within the label", () => {
    expect(variantLabels([null, null, "Outline"], zh)).toEqual(["标准 1", "标准 2", "线稿"]);
  });
});
