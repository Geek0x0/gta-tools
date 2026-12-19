import { describe, expect, it } from "vitest";
import { clusterPoints } from "./cluster";

const pt = (k: string, x: number, y: number, color = "#111") => ({ k, x, y, color });
const trio = (color = "#111") => [pt("a", 0, 0, color), pt("b", 1, 1, color), pt("c", 2, 2, color)];

describe("clusterPoints", () => {
  it("is empty without points", () => {
    expect(clusterPoints([], 2)).toEqual({ clusters: [], loose: [] });
  });

  it("clusters buckets of at least minSize and leaves small buckets loose", () => {
    const out = clusterPoints([...trio(), pt("far", 5000, 5000), pt("far2", 5001, 5001)], 1);
    expect(out.clusters.map((c) => c.n)).toEqual([3]);
    expect(out.loose.sort()).toEqual(["far", "far2"]);
  });

  it("honours minSize", () => {
    const out = clusterPoints([pt("a", 0, 0), pt("b", 1, 1)], 1, 72, 2);
    expect(out.clusters[0].n).toBe(2);
    expect(out.loose).toEqual([]);
  });

  it("uses the mean position and the count", () => {
    const [c] = clusterPoints([pt("a", 0, 0), pt("b", 100, 200), pt("c", 200, 100)], 1).clusters;
    expect(c).toMatchObject({ x: 100, y: 100, n: 3 });
  });

  it("splits buckets as the zoom grows", () => {
    const points = [...trio(), pt("d", 900, 0), pt("e", 901, 1), pt("f", 902, 2)];
    expect(clusterPoints(points, 1).clusters).toHaveLength(1);
    expect(clusterPoints(points, 6).clusters).toHaveLength(2);
  });

  it("picks the most frequent colour, first seen on ties", () => {
    expect(clusterPoints([pt("a", 0, 0, "#a"), pt("b", 1, 1, "#b"), pt("c", 2, 2, "#b")], 1).clusters[0].color).toBe("#b");
    expect(clusterPoints([pt("a", 0, 0, "#a"), pt("b", 1, 1, "#b"), pt("c", 2, 2, "#a"), pt("d", 3, 3, "#b")], 1).clusters[0].color).toBe("#a");
  });

  it("counts found among trackable points only", () => {
    const [c] = clusterPoints([{ ...pt("a", 0, 0), found: true }, { ...pt("b", 1, 1), found: false }, pt("c", 2, 2), { ...pt("d", 3, 3), found: true }], 1).clusters;
    expect(c).toMatchObject({ n: 4, tracked: 3, found: 2 });
  });
});
