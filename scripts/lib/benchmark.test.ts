import { describe, expect, it } from "vitest";
import { parseBenchmarkSpec } from "./benchmark.ts";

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
