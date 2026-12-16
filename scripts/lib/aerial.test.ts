import { describe, expect, it } from "vitest";
import { tileGrid } from "./aerial.ts";

describe("tileGrid", () => {
  it("counts tiles per zoom level", () => {
    const counts = [0, 1, 2, 3, 4, 5, 6].map((z) => {
      const g = tileGrid(z);
      return g.cols * g.rows;
    });
    expect(counts).toEqual([1, 4, 16, 64, 240, 960, 3840]);
  });

  it("halves the image size per level", () => {
    expect(tileGrid(6)).toMatchObject({ width: 15360, height: 16384, cols: 60, rows: 64 });
    expect(tileGrid(5)).toMatchObject({ width: 7680, height: 8192 });
  });
});
