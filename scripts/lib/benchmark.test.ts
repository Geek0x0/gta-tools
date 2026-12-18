import { describe, expect, it } from "vitest";
import type { PlacesData, ProgressIndexData } from "../../src/data/types.ts";
import {
  buildBenchmarkRows,
  parseBenchmarkSpec,
  renderBenchmarkReport,
  resolveOursCount,
  snapshotWarning,
  summarizePlaces,
} from "./benchmark.ts";

const tool = {
  id: "t", name: "T", evidence: ["https://example.com"],
  metrics: [{
    id: "m", label: "指标", competitor: 1, unit: "处",
    ours: { kind: "trackable" }, verdict: "match", verdictNote: "ok",
  }],
};

describe("parseBenchmarkSpec", () => {
  it("accepts a valid minimal spec", () => {
    const spec = parseBenchmarkSpec({
      collectedAt: "2026-12-17", method: ["m"], limits: ["l"],
      tools: [tool], features: [], fieldGaps: [], remediations: [],
    });
    expect(spec.tools[0].metrics[0].verdict).toBe("match");
  });

  it("rejects an unknown verdict", () => {
    const bad = { ...tool, metrics: [{ ...tool.metrics[0], verdict: "missing" }] };
    expect(() => parseBenchmarkSpec({ collectedAt: "d", method: [], limits: [], tools: [bad], features: [], fieldGaps: [], remediations: [] }))
      .toThrow(/verdict/i);
  });

  it("rejects an unknown selector kind", () => {
    const bad = { ...tool, metrics: [{ ...tool.metrics[0], ours: { kind: "bogus" } }] };
    expect(() => parseBenchmarkSpec({ collectedAt: "d", method: [], limits: [], tools: [bad], features: [], fieldGaps: [], remediations: [] }))
      .toThrow(/kind|selector/i);
  });

  it("rejects a feature for an unknown tool", () => {
    expect(() => parseBenchmarkSpec({
      collectedAt: "d", method: [], limits: [], tools: [tool],
      features: [{ id: "f", label: "F", toolId: "nope", status: "has" }],
      fieldGaps: [], remediations: [],
    })).toThrow(/toolId/);
  });

  it("rejects duplicate feature ids per tool", () => {
    const feature = { id: "f", label: "F", toolId: "t", status: "has" };
    expect(() => parseBenchmarkSpec({
      collectedAt: "d", method: [], limits: [], tools: [tool],
      features: [feature, feature], fieldGaps: [], remediations: [],
    })).toThrow(/duplicate/i);
  });
});

const places = {
  snapshot: "2026-12-16",
  groups: [
    { id: "g1", categories: [{ id: "a", count: 3 }, { id: "b", count: 2 }] },
    { id: "g2", categories: [{ id: "c", count: 5 }] },
  ],
  points: [{}, {}, {}, {}],
} as unknown as PlacesData;
const progress = { snapshot: "2026-12-16", trackable: { a: ["1", "2"], c: ["3"] }, ownable: [] } as unknown as ProgressIndexData;

describe("summarizePlaces and resolveOursCount", () => {
  it("summarizes category, group and trackable counts", () => {
    const counts = summarizePlaces(places, progress);
    expect(counts.categoryCounts.a).toBe(3);
    expect(counts.groupCounts.g1).toBe(5);
    expect(counts.trackable).toBe(3);
    expect(counts.points).toBe(4);
    expect(resolveOursCount({ kind: "categories", ids: ["a", "b"] }, counts)).toBe(5);
    expect(resolveOursCount({ kind: "group", id: "g1" }, counts)).toBe(5);
    expect(resolveOursCount({ kind: "trackable" }, counts)).toBe(3);
    expect(resolveOursCount({ kind: "all" }, counts)).toBe(4);
  });

  it("throws for an unknown category or group", () => {
    const counts = summarizePlaces(places, progress);
    expect(() => resolveOursCount({ kind: "categories", ids: ["nope"] }, counts)).toThrow(/unknown category/);
    expect(() => resolveOursCount({ kind: "group", id: "nope" }, counts)).toThrow(/unknown group/);
  });
});

describe("buildBenchmarkRows", () => {
  it("computes delta only for match and gap verdicts", () => {
    const spec = parseBenchmarkSpec({
      collectedAt: "d", method: [], limits: [],
      tools: [{ id: "t", name: "T", evidence: ["e"], metrics: [
        { id: "m1", label: "差", competitor: 34, unit: "处", ours: { kind: "trackable" }, verdict: "gap", verdictNote: "n" },
        { id: "m2", label: "不可复现", competitor: 407, unit: "处", ours: { kind: "trackable" }, verdict: "unreproducible", verdictNote: "n" },
      ] }],
      features: [], fieldGaps: [], remediations: [],
    });
    const rows = buildBenchmarkRows(spec, { snapshot: "d", categoryCounts: {}, groupCounts: {}, trackable: 373, points: 0 });
    expect(rows[0].ours).toBe(373);
    expect(rows[0].delta).toBe(339);
    expect(rows[1].ours).toBe(373);
    expect(rows[1].delta).toBeNull();
  });
});

describe("renderBenchmarkReport", () => {
  it("renders every section and escapes table pipes", () => {
    const spec = parseBenchmarkSpec({
      collectedAt: "2026-12-17",
      method: ["海报"], limits: ["未解包"],
      tools: [{ id: "t", name: "T", evidence: ["https://e"], metrics: [
        { id: "m", label: "保险箱", competitor: 407, unit: "处", ours: { kind: "trackable" },
          verdict: "unreproducible", verdictNote: "a|b" },
      ] }],
      features: [{ id: "f", label: "搜索", toolId: "t", status: "has" }],
      fieldGaps: [{ label: "密码", detail: "在描述里" }],
      remediations: [{ gap: "保险箱", suggestion: "不导入", source: "s" }],
    });
    const md = renderBenchmarkReport(spec, buildBenchmarkRows(spec, {
      snapshot: "2026-12-16", categoryCounts: {}, groupCounts: {}, trackable: 2506, points: 20342,
    }), { placesSnapshot: "2026-12-16", progressSnapshot: "2026-12-16" });
    expect(md).toContain("# 竞品数据差集报告（2026-12-17）");
    expect(md).toContain("## 证据与方法");
    expect(md).toContain("## 计数差集");
    expect(md).toContain("## 功能差集");
    expect(md).toContain("## 字段缺口");
    expect(md).toContain("## 可取证改进");
    expect(md).toContain("2,506");
    expect(md).toContain("a\\|b");
    expect(md).toContain("npm run bench");
  });
});

describe("snapshotWarning", () => {
  it("warns only when snapshots differ", () => {
    expect(snapshotWarning("2026-12-16", "2026-12-16")).toBeNull();
    expect(snapshotWarning("2026-12-16", "2026-12-17")).toContain("2026-12-17");
  });
});
