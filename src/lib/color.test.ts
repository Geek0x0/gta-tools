import { describe, expect, it } from "vitest";
import { chipBackground, iconInk, luminance } from "./color";

describe("iconInk", () => {
  it("computes relative luminance", () => {
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#FFFFFF")).toBeCloseTo(1);
  });

  it("uses a dark icon on light swatches and a white icon on dark ones", () => {
    expect(iconInk("#F5F5F0")).toContain("11, 13, 26");
    expect(iconInk("#111111")).toContain("255, 255, 255");
    expect(iconInk("#D62839")).toContain("255, 255, 255");
  });
});

describe("chipBackground", () => {
  it("is solid for one colour", () => {
    expect(chipBackground(["#112233"])).toBe("#112233");
  });

  it("puts the base on the left half and one overlay on the right half", () => {
    expect(chipBackground(["#111111", "#222222"])).toBe("linear-gradient(90deg, #111111 0 50%, #222222 50% 100%)");
  });

  it("splits the right half into equal bands for several overlays", () => {
    expect(chipBackground(["#111111", "#222222", "#333333", "#444444"])).toBe(
      "linear-gradient(90deg, #111111 0 50%, #222222 50% 66.66666666666667%, #333333 66.66666666666667% 83.33333333333334%, #444444 83.33333333333334% 100%)",
    );
  });
});
