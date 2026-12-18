import { describe, expect, it } from "vitest";
import type { PlacePoint } from "../data/types";
import { quickLayerIds, shouldCluster, visiblePoints } from "./mapView";

const point = (k: string, c: string, tr?: boolean): PlacePoint => ({ k, c, n: k, x: 0, y: 0, s: "gtavimap", tr });

describe("map view logic", () => {
  it("collection wins over route and enabled filters", () => {
    const p = point("p", "outside");
    expect(visiblePoints({ collection: { points: [p] }, routeCat: "route", enabled: new Set(), pointsByCat: new Map(), catMeta: new Map(), foundSet: new Set(), hideFound: true })).toEqual([{ p, color: "#888", trackable: false, found: false }]);
  });
  it("route mode shows only that category and applies hideFound", () => {
    const p = point("p", "route");
    const q = point("q", "other");
    const args = { collection: null, routeCat: "route", enabled: new Set(["other"]), pointsByCat: new Map([["route", [p]], ["other", [q]]]), catMeta: new Map(), foundSet: new Set(["p"]), hideFound: true };
    expect(visiblePoints(args).map((x) => x.p)).toEqual([]);
    expect(visiblePoints({ ...args, hideFound: false }).map((x) => x.p)).toEqual([p]);
  });
  it("hideFound removes found points in normal mode", () => {
    const p = point("p", "a");
    expect(visiblePoints({ collection: null, routeCat: null, enabled: new Set(["a"]), pointsByCat: new Map([["a", [p]]]), catMeta: new Map(), foundSet: new Set(["p"]), hideFound: true })).toEqual([]);
  });
  it("falls back to #888 color and trackable from point.tr", () => {
    const p = point("p", "a", true);
    expect(visiblePoints({ collection: null, routeCat: null, enabled: new Set(["a"]), pointsByCat: new Map([["a", [p]]]), catMeta: new Map(), foundSet: new Set(), hideFound: false })).toEqual([{ p, color: "#888", trackable: true, found: false }]);
  });
  it("clusters only at zoom <= 2 with more than 300 points", () => {
    expect(shouldCluster({ routeCat: null, hasCollection: false, zoom: 2, count: 301 })).toBe(true);
    expect(shouldCluster({ routeCat: null, hasCollection: false, zoom: 2, count: 300 })).toBe(false);
    expect(shouldCluster({ routeCat: null, hasCollection: false, zoom: 3, count: 999 })).toBe(false);
    expect(shouldCluster({ routeCat: "x", hasCollection: false, zoom: 1, count: 999 })).toBe(false);
    expect(shouldCluster({ routeCat: null, hasCollection: true, zoom: 1, count: 999 })).toBe(false);
  });
  it("expands quick layers by group and drops unknown categories", () => {
    const places = { snapshot: "", points: [], groups: [{ id: "g", en: "", zh: "", color: "", defaultOn: false, categories: [{ id: "a", en: "", zh: "", count: 0, track: false }, { id: "b", en: "", zh: "", count: 0, track: false }] }] };
    expect(quickLayerIds(places, new Map([["a", {}]]), { group: "g" })).toEqual(["a"]);
    expect(quickLayerIds(places, new Map([["a", {}]]), { cats: ["a", "missing"] })).toEqual(["a"]);
  });
});
