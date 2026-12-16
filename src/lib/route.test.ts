import { describe, expect, it } from "vitest";
import { buildRoute, nextRouteStop, routeLength } from "./route";

const pt = (k: string, x: number, y: number) => ({ k, x, y });

describe("buildRoute", () => {
  it("is empty for no points and handles one point", () => {
    expect(buildRoute([])).toEqual([]);
    expect(buildRoute([pt("a", 1, 1)])).toEqual(["a"]);
  });

  it("visits every point exactly once", () => {
    const points = Array.from({ length: 30 }, (_, i) => pt(`p${i}`, (i * 37) % 101, (i * 53) % 97));
    const route = buildRoute(points);
    expect([...route].sort()).toEqual(points.map((p) => p.k).sort());
  });

  it("starts at the northernmost point, smallest x on ties", () => {
    const points = [pt("a", 0, 0), pt("b", 5, 10), pt("c", 2, 10), pt("d", 9, 3)];
    expect(buildRoute(points)[0]).toBe("c");
  });

  it("starts at startKey when given, otherwise falls back when it is unknown", () => {
    const points = [pt("a", 0, 0), pt("b", 5, 10), pt("c", 2, 5)];
    expect(buildRoute(points, "a")[0]).toBe("a");
    expect(buildRoute(points, "zzz")[0]).toBe("b");
  });

  it("breaks nearest-neighbour ties by input order", () => {
    const points = [pt("s", 0, 10), pt("r", 5, 0), pt("l", -5, 0)];
    expect(buildRoute(points, "s")).toEqual(["s", "r", "l"]);
  });

  it("uncrosses a crossed path with 2-opt", () => {
    const points = [pt("a", 0, 0), pt("b", 10, 10), pt("c", 10, 0), pt("d", 0, 10)];
    const nearest = [points[0], points[1], points[2], points[3]];
    const route = buildRoute(points, "a");
    const byKey = new Map(points.map((p) => [p.k, p]));
    expect(routeLength(route.map((k) => byKey.get(k)!))).toBeLessThan(routeLength(nearest));
    expect(routeLength(route.map((k) => byKey.get(k)!))).toBeCloseTo(30);
  });

  it("is deterministic", () => {
    const points = Array.from({ length: 20 }, (_, i) => pt(`p${i}`, (i * 31) % 59, (i * 17) % 43));
    expect(buildRoute(points)).toEqual(buildRoute(points));
  });
});

describe("nextRouteStop", () => {
  it("returns the first other stop, or null when no other stop remains", () => {
    expect(nextRouteStop(["a", "b", "c"], "a")).toBe("b");
    expect(nextRouteStop(["a", "b", "c"], "b")).toBe("a");
    expect(nextRouteStop(["a"], "a")).toBeNull();
    expect(nextRouteStop([], "a")).toBeNull();
    expect(nextRouteStop(["a", "b"], "missing")).toBe("a");
  });
});
