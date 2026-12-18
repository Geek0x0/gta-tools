import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { PlacesData, ProgressIndexData } from "../../src/data/types.ts";
import {
  buildBenchmarkRows,
  parseBenchmarkSpec,
  readBenchmarkSpec,
  renderBenchmarkReport,
  resolveOursCount,
  snapshotWarning,
  summarizePlaces,
} from "./benchmark.ts";

const tool = {
  id: "t",
  name: "T",
  evidence: ["https://example.com"],
  metrics: [{
    id: "m",
    label: "指标",
    competitor: 1,
    unit: "处",
    ours: { kind: "trackable" },
    verdict: "match",
    verdictNote: "ok",
  }],
};

function rawSpec(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    collectedAt: "2026-12-17",
    method: ["m"],
    limits: ["l"],
    tools: [tool],
    features: [],
    fieldGaps: [],
    remediations: [],
    ...overrides,
  };
}

const committedSpecPath = fileURLToPath(new URL("../spec/competitor-benchmarks.json", import.meta.url));

describe("parseBenchmarkSpec", () => {
  it("accepts a valid minimal spec", () => {
    const spec = parseBenchmarkSpec(rawSpec());
    expect(spec.tools[0].metrics[0].verdict).toBe("match");
  });

  it("rejects an unknown verdict with a consistent spec path", () => {
    const bad = { ...tool, metrics: [{ ...tool.metrics[0], verdict: "missing" }] };
    expect(() => parseBenchmarkSpec(rawSpec({ tools: [bad] })))
      .toThrow("spec.tools[0].metrics[0].verdict");
  });

  it("rejects an unknown selector kind", () => {
    const bad = { ...tool, metrics: [{ ...tool.metrics[0], ours: { kind: "bogus" } }] };
    expect(() => parseBenchmarkSpec(rawSpec({ tools: [bad] })))
      .toThrow(/kind|selector/i);
  });

  it("rejects a feature for an unknown tool", () => {
    expect(() => parseBenchmarkSpec(rawSpec({
      features: [{ id: "f", label: "F", toolId: "nope", status: "has", note: "poster" }],
    }))).toThrow(/toolId/);
  });

  it("rejects duplicate feature ids per tool", () => {
    const feature = { id: "f", label: "F", toolId: "t", status: "has", note: "poster" };
    expect(() => parseBenchmarkSpec(rawSpec({ features: [feature, feature] })))
      .toThrow(/duplicate/i);
  });

  it("requires non-empty feature evidence or a note", () => {
    const feature = { id: "f", label: "F", toolId: "t", status: "has" };
    expect(() => parseBenchmarkSpec(rawSpec({ features: [feature] })))
      .toThrow(/features\[0\].*(evidence|note)/);
    expect(() => parseBenchmarkSpec(rawSpec({
      features: [{ ...feature, evidence: [], note: "" }],
    }))).toThrow(/features\[0\].*(evidence|note)/);

    const noteOnly = parseBenchmarkSpec(rawSpec({ features: [{ ...feature, note: "海报文字" }] }));
    const evidenceOnly = parseBenchmarkSpec(rawSpec({ features: [{ ...feature, evidence: ["https://e"] }] }));
    expect(noteOnly.features[0].note).toBe("海报文字");
    expect(evidenceOnly.features[0].evidence).toEqual(["https://e"]);
  });

  it("requires non-empty remediation permission", () => {
    const remediation = { gap: "g", suggestion: "s", source: "source" };
    expect(() => parseBenchmarkSpec(rawSpec({ remediations: [remediation] })))
      .toThrow(/remediations\[0\]\.permission/);
    expect(() => parseBenchmarkSpec(rawSpec({ remediations: [{ ...remediation, permission: "" }] })))
      .toThrow(/remediations\[0\]\.permission/);
  });

  it("includes the file path in JSON read and parse errors", () => {
    const directory = mkdtempSync(join(tmpdir(), "benchmark-spec-"));
    const malformedPath = join(directory, "malformed.json");
    const missingPath = join(directory, "missing.json");
    try {
      writeFileSync(malformedPath, "{");
      expect(() => readBenchmarkSpec(malformedPath)).toThrow(malformedPath);
      expect(() => readBenchmarkSpec(missingPath)).toThrow(missingPath);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

describe("committed benchmark spec", () => {
  it("parses and covers every feature and remediation provenance field", () => {
    const spec = readBenchmarkSpec(committedSpecPath);
    expect(spec.features).toHaveLength(20);
    for (const feature of spec.features) {
      expect(Boolean(feature.evidence?.length || feature.note?.trim())).toBe(true);
    }
    expect(spec.remediations.length).toBeGreaterThan(0);
    for (const remediation of spec.remediations) {
      expect(remediation.permission.trim()).not.toBe("");
      expect(remediation.source).not.toContain("docs/superpowers/specs/");
    }
    expect(spec.remediations.some((remediation) =>
      remediation.source.includes("scripts/spec/competitor-benchmarks.json")
      && remediation.source.includes("docs/reports/competitor-gap-2026-12-17.md")
    )).toBe(true);

    const metrics = spec.tools.flatMap((entry) => entry.metrics);
    expect(metrics.find((metric) => metric.id === "safes")?.verdict).toBe("unreproducible");
    expect(metrics.find((metric) => metric.id === "keypad-doors")?.verdict).toBe("unreproducible");
    const treasure = metrics.find((metric) => metric.id === "treasure-total");
    expect(treasure?.candidates?.map((candidate) => candidate.selector.kind)).toContain("treasure");
  });

  it("contains no hand-authored copies of derived counts or deltas in prose", () => {
    const spec = readBenchmarkSpec(committedSpecPath);
    const prose = [
      ...spec.method,
      ...spec.limits,
      ...spec.tools.flatMap((entry) => entry.metrics.map((metric) => metric.verdictNote)),
      ...spec.fieldGaps.flatMap((gap) => [gap.label, gap.detail]),
      ...spec.remediations.flatMap((remediation) => [
        remediation.gap,
        remediation.suggestion,
        remediation.source,
        remediation.permission,
      ]),
    ].join("\n");

    for (const literal of ["482", "2,506", "2506", "996", "20,342", "20342", "397", "373", "18 套", "多 2", "多2", "缺 34", "缺34"]) {
      expect(prose).not.toContain(literal);
    }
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
const progress = {
  snapshot: "2026-12-16",
  trackable: { a: ["1", "2"], c: ["3"] },
  ownable: [],
} as unknown as ProgressIndexData;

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

  it("sums treasure categories and tolerates missing data", () => {
    const counts = summarizePlaces(
      { ...places, treasureCategories: ["a", "c"] },
      progress,
    );
    expect(counts.treasure).toBe(8);
    expect(resolveOursCount({ kind: "treasure" }, counts)).toBe(8);
    expect(resolveOursCount({ kind: "treasure" }, summarizePlaces(places, progress))).toBe(0);
    expect(summarizePlaces({ ...places, treasureCategories: ["a", "a", "c"] }, progress).treasure).toBe(8);
    expect(() => summarizePlaces({ ...places, treasureCategories: ["nope"] }, progress))
      .toThrow(`unknown treasure category ${JSON.stringify("nope")}`);
  });

  it("throws for an unknown category or group", () => {
    const counts = summarizePlaces(places, progress);
    expect(() => resolveOursCount({ kind: "categories", ids: ["nope"] }, counts)).toThrow(/unknown category/);
    expect(() => resolveOursCount({ kind: "group", id: "nope" }, counts)).toThrow(/unknown group/);
  });

  it.each(["constructor", "toString", "__proto__"])("rejects prototype key %s for categories and groups", (key) => {
    const counts = summarizePlaces(places, progress);
    expect(() => resolveOursCount({ kind: "categories", ids: [key] }, counts))
      .toThrow(`unknown category ${JSON.stringify(key)}`);
    expect(() => resolveOursCount({ kind: "group", id: key }, counts))
      .toThrow(`unknown group ${JSON.stringify(key)}`);
  });

  it("resolves own zero counts instead of treating them as missing", () => {
    const counts = {
      snapshot: "d",
      categoryCounts: { empty: 0 },
      groupCounts: { empty: 0 },
      trackable: 0,
      treasure: 0,
      points: 0,
    };
    expect(resolveOursCount({ kind: "categories", ids: ["empty"] }, counts)).toBe(0);
    expect(resolveOursCount({ kind: "group", id: "empty" }, counts)).toBe(0);
    expect(resolveOursCount({ kind: "trackable" }, counts)).toBe(0);
    expect(resolveOursCount({ kind: "all" }, counts)).toBe(0);
  });
});

describe("buildBenchmarkRows", () => {
  it("computes match/gap deltas and keeps non-comparable deltas null", () => {
    const spec = parseBenchmarkSpec(rawSpec({
      tools: [{ ...tool, metrics: [
        { id: "gap", label: "差距", competitor: 34, unit: "处", ours: { kind: "trackable" }, verdict: "gap", verdictNote: "n" },
        { id: "match", label: "一致", competitor: 373, unit: "处", ours: { kind: "trackable" }, verdict: "match", verdictNote: "n" },
        { id: "scope", label: "口径", competitor: 5304, unit: "处", ours: { kind: "trackable" }, verdict: "different-scope", verdictNote: "n" },
        { id: "unknown", label: "不可复现", competitor: 407, unit: "处", ours: { kind: "trackable" }, verdict: "unreproducible", verdictNote: "n" },
      ] }],
    }));
    const rows = buildBenchmarkRows(spec, {
      snapshot: "d",
      categoryCounts: {},
      groupCounts: {},
      trackable: 373,
      treasure: 0,
      points: 0,
    });
    expect(rows.map((row) => [row.metric.id, row.delta])).toEqual([
      ["gap", 339],
      ["match", 0],
      ["scope", null],
      ["unknown", null],
    ]);
  });

  it("preserves tool, metric and candidate declaration order", () => {
    const otherTool = {
      ...tool,
      id: "u",
      name: "U",
      metrics: [{ ...tool.metrics[0], id: "last" }],
    };
    const orderedTool = {
      ...tool,
      metrics: [
        { ...tool.metrics[0], id: "first" },
        {
          ...tool.metrics[0],
          id: "second",
          candidates: [
            { label: "可追踪", selector: { kind: "trackable" } },
            { label: "全部", selector: { kind: "all" } },
          ],
        },
      ],
    };
    const spec = parseBenchmarkSpec(rawSpec({ tools: [orderedTool, otherTool] }));
    const rows = buildBenchmarkRows(spec, {
      snapshot: "d",
      categoryCounts: {},
      groupCounts: {},
      trackable: 3,
      treasure: 0,
      points: 4,
    });
    expect(rows.map((row) => `${row.toolId}:${row.metric.id}`)).toEqual(["t:first", "t:second", "u:last"]);
    expect(rows[1].candidates).toEqual([{ label: "可追踪", count: 3 }, { label: "全部", count: 4 }]);
  });
});

describe("renderBenchmarkReport", () => {
  it("renders caveats, provenance, permissions and escaped backslash-pipe fixtures", () => {
    const spec = parseBenchmarkSpec(rawSpec({
      method: ["海报"],
      limits: ["未解包"],
      tools: [{ ...tool, evidence: ["https://e"], metrics: [{
        id: "m",
        label: "保险箱",
        competitor: 407,
        unit: "处",
        ours: { kind: "trackable" },
        verdict: "unreproducible",
        verdictNote: String.raw`a\|b`,
      }] }],
      features: [
        { id: "f", label: "搜索", toolId: "t", status: "has", evidence: ["e1", "e2"] },
        { id: "n", label: "记录", toolId: "t", status: "none", note: "海报未展示" },
      ],
      fieldGaps: [{ label: "密码", detail: "在描述里" }],
      remediations: [{
        gap: "保险箱",
        suggestion: "不导入",
        source: "scripts/spec/competitor-benchmarks.json；docs/reports/competitor-gap-2026-12-17.md",
        permission: "需授权",
      }],
    }));
    const md = renderBenchmarkReport(spec, buildBenchmarkRows(spec, {
      snapshot: "2026-12-16",
      categoryCounts: {},
      groupCounts: {},
      trackable: 2506,
      treasure: 0,
      points: 20342,
    }), { placesSnapshot: "2026-12-16", progressSnapshot: "2026-12-16" });

    expect(md).toContain("# 竞品数据差集报告（2026-12-17）");
    for (const heading of ["## 证据与方法", "## 计数差集", "## 功能差集", "## 字段缺口", "## 可取证改进", "## 复现"]) {
      expect(md).toContain(heading);
    }
    expect(md).toContain("竞品数字均为其公布值，未经复核；本报告只做数量级对比，不做点位级核对。");
    expect(md).toContain(String.raw`a\\\|b`);
    expect(md).toContain("| 功能 | 工具 | 状态 | 依据 |");
    expect(md).toContain("e1、e2");
    expect(md).toContain("海报未展示");
    expect(md).toContain("来源：scripts/spec/competitor-benchmarks.json；docs/reports/competitor-gap-2026-12-17.md");
    expect(md).toContain("许可/权限：需授权");
    expect(md).toContain("任何导入前需人工复核，且不得直接复制竞品数据。");
    expect(md).not.toContain("docs/superpowers/specs/");
    expect(md).toContain("npm run bench");
  });

  it("renders coverage only for comparable verdicts with a positive competitor count", () => {
    const metrics = [
      { id: "positive", label: "正例", competitor: 4, unit: "处", ours: { kind: "trackable" }, verdict: "match", verdictNote: "n" },
      { id: "zero", label: "零竞品", competitor: 0, unit: "处", ours: { kind: "trackable" }, verdict: "gap", verdictNote: "n" },
      { id: "scope", label: "口径", competitor: 2, unit: "处", ours: { kind: "trackable" }, verdict: "different-scope", verdictNote: "n" },
      { id: "unknown", label: "不可复现", competitor: 2, unit: "处", ours: { kind: "trackable" }, verdict: "unreproducible", verdictNote: "n" },
    ];
    const spec = parseBenchmarkSpec(rawSpec({ tools: [{ ...tool, metrics }] }));
    const rows = buildBenchmarkRows(spec, {
      snapshot: "d",
      categoryCounts: {},
      groupCounts: {},
      trackable: 3,
      treasure: 0,
      points: 0,
    });
    const md = renderBenchmarkReport(spec, rows, { placesSnapshot: "d", progressSnapshot: "d" });

    expect(md).toContain("| 工具 | 指标 | 竞品 | 我方 | 我方−竞品 | 覆盖率 | 结论 | 依据 |");
    expect(md).toContain("| T | 正例（处） | 4 | 3 | -1 | 75.0% | 一致 | n |");
    expect(md).toContain("| T | 零竞品（处） | 0 | 3 | 3 | — | 差距 | n |");
    expect(md).toContain("| T | 口径（处） | 2 | 3 | — | — | 口径不同 | n |");
    expect(md).toContain("| T | 不可复现（处） | 2 | 3 | — | — | 无法复现 | n |");
  });
});

describe("snapshotWarning", () => {
  it("returns the exact warning only when snapshots differ", () => {
    expect(snapshotWarning("2026-12-16", "2026-12-16")).toBeNull();
    expect(snapshotWarning("2026-12-16", "2026-12-17")).toBe(
      "places snapshot 2026-12-16 != progress snapshot 2026-12-17; rerun npm run data",
    );
  });
});
