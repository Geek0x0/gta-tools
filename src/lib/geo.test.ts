import { describe, expect, it } from "vitest";
import { landExtent, markerRadius, pmTileAddress, worldToPixel } from "./geo";

describe("worldToPixel", () => {
  it("maps the north-west corner to the origin", () => {
    expect(worldToPixel(-15872, 13312, 0)).toEqual([0, 0]);
  });

  it("maps the south-east corner at zoom 0", () => {
    expect(worldToPixel(8704, -11264, 0)).toEqual([256, 256]);
  });

  it("scales with zoom", () => {
    expect(worldToPixel(8704, -11264, 6)).toEqual([16384, 16384]);
  });
});

describe("markerRadius", () => {
  it("grows with zoom and is clamped", () => {
    expect([0, 1, 2, 3, 4, 5, 8].map(markerRadius)).toEqual([3, 3, 4, 5, 6, 6, 6]);
  });
});

describe("landExtent", () => {
  it("returns [lat, lng] corners padded by the fraction", () => {
    expect(landExtent([{ x: 0, y: 0 }, { x: 100, y: 200 }], 0.1)).toEqual([
      [-20, -10],
      [220, 110],
    ]);
  });
});

describe("pmTileAddress", () => {
  it("maps our tiles into the archive pyramid", () => {
    expect(pmTileAddress(0, 0, 0)).toEqual({ z: 8, x: 127, y: 127 });
    expect(pmTileAddress(8, 155, 137)).toEqual({ z: 16, x: 32667, y: 32649 });
  });
});
