import { readFileSync } from "node:fs";
import type { PlacesData, ProgressIndexData } from "../../src/data/types.ts";

export type Verdict = "match" | "gap" | "different-scope" | "unreproducible";

export type OursSelector =
  | { kind: "categories"; ids: string[] }
  | { kind: "group"; id: string }
  | { kind: "trackable" }
  | { kind: "all" };

export interface BenchmarkMetric {
  id: string;
  label: string;
  competitor: number;
  unit: string;
  ours: OursSelector;
  candidates?: { label: string; selector: OursSelector }[];
  verdict: Verdict;
  verdictNote: string;
}

export interface BenchmarkFeature {
  id: string;
  label: string;
  toolId: string;
  status: "has" | "partial" | "none";
  note?: string;
}

export interface BenchmarkTool {
  id: string;
  name: string;
  evidence: string[];
  metrics: BenchmarkMetric[];
}

export interface BenchmarkSpec {
  collectedAt: string;
  method: string[];
  limits: string[];
  tools: BenchmarkTool[];
  features: BenchmarkFeature[];
  fieldGaps: { label: string; detail: string }[];
  remediations: { gap: string; suggestion: string; source: string }[];
}

const VERDICTS: readonly Verdict[] = ["match", "gap", "different-scope", "unreproducible"];
const SELECTOR_KINDS = ["categories", "group", "trackable", "all"] as const;
const FEATURE_STATUSES: readonly BenchmarkFeature["status"][] = ["has", "partial", "none"];

function toObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${path}: expected an object`);
  }
  return value as Record<string, unknown>;
}

function toArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${path}: expected an array`);
  return value;
}

function toString(value: unknown, path: string): string {
  if (typeof value !== "string") throw new Error(`${path}: expected a string`);
  return value;
}

function toNonEmptyString(value: unknown, path: string): string {
  const text = toString(value, path);
  if (text.length === 0) throw new Error(`${path}: expected a non-empty string`);
  return text;
}

function toNumber(value: unknown, path: string): number {
  if (typeof value !== "number") throw new Error(`${path}: expected a number`);
  return value;
}

function toStringArray(value: unknown, path: string): string[] {
  const items = toArray(value, path);
  return items.map((item, index) => toString(item, `${path}[${index}]`));
}

function toNonEmptyStringArray(value: unknown, path: string): string[] {
  const items = toArray(value, path);
  if (items.length === 0) throw new Error(`${path}: expected a non-empty array`);
  return items.map((item, index) => toNonEmptyString(item, `${path}[${index}]`));
}

function parseSelector(value: unknown, path: string): OursSelector {
  const source = toObject(value, path);
  const kind = toString(source.kind, `${path}.kind`);

  switch (kind) {
    case "categories": {
      const ids = toStringArray(source.ids, `${path}.ids`);
      if (ids.length === 0) throw new Error(`${path}.ids: expected a non-empty array`);
      return { kind, ids };
    }
    case "group": {
      const id = toNonEmptyString(source.id, `${path}.id`);
      return { kind, id };
    }
    case "trackable":
    case "all":
      return { kind };
    default:
      throw new Error(
        `${path}.kind: unknown selector kind ${JSON.stringify(kind)} (expected ${SELECTOR_KINDS.join("|")})`,
      );
  }
}

function parseMetric(value: unknown, path: string): BenchmarkMetric {
  const source = toObject(value, path);
  const competitor = toNumber(source.competitor, `${path}.competitor`);
  if (!Number.isFinite(competitor) || competitor < 0) {
    throw new Error(`${path}.competitor: expected a finite non-negative number`);
  }

  const verdict = toString(source.verdict, `${path}.verdict`);
  if (!VERDICTS.includes(verdict as Verdict)) {
    throw new Error(
      `${path}.verdict: unknown verdict ${JSON.stringify(verdict)} (expected ${VERDICTS.join("|")})`,
    );
  }

  const metric: BenchmarkMetric = {
    id: toNonEmptyString(source.id, `${path}.id`),
    label: toString(source.label, `${path}.label`),
    competitor,
    unit: toString(source.unit, `${path}.unit`),
    ours: parseSelector(source.ours, `${path}.ours`),
    verdict: verdict as Verdict,
    verdictNote: toString(source.verdictNote, `${path}.verdictNote`),
  };

  if (source.candidates !== undefined) {
    metric.candidates = toArray(source.candidates, `${path}.candidates`).map((candidate, index) => {
      const candidatePath = `${path}.candidates[${index}]`;
      const candidateSource = toObject(candidate, candidatePath);
      return {
        label: toString(candidateSource.label, `${candidatePath}.label`),
        selector: parseSelector(candidateSource.selector, `${candidatePath}.selector`),
      };
    });
  }

  return metric;
}

function parseTool(value: unknown, path: string): BenchmarkTool {
  const source = toObject(value, path);
  return {
    id: toNonEmptyString(source.id, `${path}.id`),
    name: toNonEmptyString(source.name, `${path}.name`),
    evidence: toNonEmptyStringArray(source.evidence, `${path}.evidence`),
    metrics: toArray(source.metrics, `${path}.metrics`).map((metric, index) =>
      parseMetric(metric, `${path}.metrics[${index}]`),
    ),
  };
}

function parseFeature(value: unknown, path: string, toolIds: ReadonlySet<string>): BenchmarkFeature {
  const source = toObject(value, path);
  const toolId = toNonEmptyString(source.toolId, `${path}.toolId`);
  if (!toolIds.has(toolId)) {
    throw new Error(`${path}.toolId: unknown tool ${JSON.stringify(toolId)}`);
  }

  const status = toString(source.status, `${path}.status`);
  if (!FEATURE_STATUSES.includes(status as BenchmarkFeature["status"])) {
    throw new Error(
      `${path}.status: unknown feature status ${JSON.stringify(status)} (expected ${FEATURE_STATUSES.join("|")})`,
    );
  }

  const feature: BenchmarkFeature = {
    id: toNonEmptyString(source.id, `${path}.id`),
    label: toString(source.label, `${path}.label`),
    toolId,
    status: status as BenchmarkFeature["status"],
  };
  if (source.note !== undefined) feature.note = toString(source.note, `${path}.note`);
  return feature;
}

export function parseBenchmarkSpec(raw: unknown): BenchmarkSpec {
  const source = toObject(raw, "spec");

  const tools = toArray(source.tools, "tools").map((tool, index) =>
    parseTool(tool, `tools[${index}]`),
  );

  const toolIds = new Set<string>();
  tools.forEach((tool, index) => {
    if (toolIds.has(tool.id)) throw new Error(`tools[${index}].id: duplicate tool id ${JSON.stringify(tool.id)}`);
    toolIds.add(tool.id);
  });

  const features = toArray(source.features, "features").map((feature, index) =>
    parseFeature(feature, `features[${index}]`, toolIds),
  );

  const featureKeys = new Set<string>();
  features.forEach((feature, index) => {
    const key = `${feature.toolId}\0${feature.id}`;
    if (featureKeys.has(key)) {
      throw new Error(
        `features[${index}]: duplicate feature id ${JSON.stringify(feature.id)} for tool ${JSON.stringify(feature.toolId)}`,
      );
    }
    featureKeys.add(key);
  });

  return {
    collectedAt: toString(source.collectedAt, "collectedAt"),
    method: toStringArray(source.method, "method"),
    limits: toStringArray(source.limits, "limits"),
    tools,
    features,
    fieldGaps: toArray(source.fieldGaps, "fieldGaps").map((gap, index) => {
      const path = `fieldGaps[${index}]`;
      const gapSource = toObject(gap, path);
      return {
        label: toString(gapSource.label, `${path}.label`),
        detail: toString(gapSource.detail, `${path}.detail`),
      };
    }),
    remediations: toArray(source.remediations, "remediations").map((remediation, index) => {
      const path = `remediations[${index}]`;
      const remediationSource = toObject(remediation, path);
      return {
        gap: toString(remediationSource.gap, `${path}.gap`),
        suggestion: toString(remediationSource.suggestion, `${path}.suggestion`),
        source: toString(remediationSource.source, `${path}.source`),
      };
    }),
  };
}

export function readBenchmarkSpec(path: string): BenchmarkSpec {
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  return parseBenchmarkSpec(raw);
}

export interface OursCounts {
  snapshot: string;
  categoryCounts: Record<string, number>;
  groupCounts: Record<string, number>;
  trackable: number;
  points: number;
}

export function summarizePlaces(places: PlacesData, progress: ProgressIndexData): OursCounts {
  const categoryCounts: Record<string, number> = {};
  const groupCounts: Record<string, number> = {};

  for (const group of places.groups) {
    let groupTotal = 0;
    for (const category of group.categories) {
      categoryCounts[category.id] = (categoryCounts[category.id] ?? 0) + category.count;
      groupTotal += category.count;
    }
    groupCounts[group.id] = groupTotal;
  }

  const trackable = Object.values(progress.trackable).reduce((n, keys) => n + keys.length, 0);

  return {
    snapshot: places.snapshot,
    categoryCounts,
    groupCounts,
    trackable,
    points: places.points.length,
  };
}

export function snapshotWarning(placesSnapshot: string, progressSnapshot: string): string | null {
  if (placesSnapshot === progressSnapshot) return null;
  return `places snapshot ${placesSnapshot} != progress snapshot ${progressSnapshot}; rerun npm run data`;
}

export function resolveOursCount(selector: OursSelector, counts: OursCounts): number {
  switch (selector.kind) {
    case "categories": {
      let total = 0;
      for (const id of selector.ids) {
        const count = counts.categoryCounts[id];
        if (count === undefined) throw new Error(`unknown category ${JSON.stringify(id)}`);
        total += count;
      }
      return total;
    }
    case "group": {
      const count = counts.groupCounts[selector.id];
      if (count === undefined) throw new Error(`unknown group ${JSON.stringify(selector.id)}`);
      return count;
    }
    case "trackable":
      return counts.trackable;
    case "all":
      return counts.points;
  }
}

export interface BenchmarkRow {
  toolId: string;
  toolName: string;
  metric: BenchmarkMetric;
  ours: number;
  delta: number | null;
  candidates: { label: string; count: number }[];
}

function hasDelta(verdict: Verdict): boolean {
  return verdict === "match" || verdict === "gap";
}

export function buildBenchmarkRows(spec: BenchmarkSpec, counts: OursCounts): BenchmarkRow[] {
  const rows: BenchmarkRow[] = [];

  for (const tool of spec.tools) {
    for (const metric of tool.metrics) {
      const ours = resolveOursCount(metric.ours, counts);
      const delta = hasDelta(metric.verdict) ? ours - metric.competitor : null;
      const candidates = (metric.candidates ?? []).map((candidate) => ({
        label: candidate.label,
        count: resolveOursCount(candidate.selector, counts),
      }));

      rows.push({
        toolId: tool.id,
        toolName: tool.name,
        metric,
        ours,
        delta,
        candidates,
      });
    }
  }

  return rows;
}

const VERDICT_LABELS: Record<Verdict, string> = {
  match: "一致",
  gap: "差距",
  "different-scope": "口径不同",
  unreproducible: "无法复现",
};

const FEATURE_STATUS_LABELS: Record<BenchmarkFeature["status"], string> = {
  has: "有",
  partial: "部分",
  none: "无",
};

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

function escapeCell(text: string): string {
  return text.replace(/\r\n|\r|\n/g, " ").replace(/\|/g, "\\|");
}

function metricHeading(metric: BenchmarkMetric): string {
  const label = escapeCell(metric.label);
  return metric.unit === "" ? label : `${label}（${escapeCell(metric.unit)}）`;
}

function renderEvidenceSection(spec: BenchmarkSpec): string[] {
  const lines = ["## 证据与方法", ""];

  lines.push("方法：", "");
  if (spec.method.length === 0) lines.push("- （无）");
  for (const item of spec.method) lines.push(`- ${escapeCell(item)}`);

  lines.push("", "限制：", "");
  if (spec.limits.length === 0) lines.push("- （无）");
  for (const item of spec.limits) lines.push(`- ${escapeCell(item)}`);

  lines.push("", "证据：", "");
  for (const tool of spec.tools) {
    for (const url of tool.evidence) {
      lines.push(`- ${escapeCell(tool.name)}：${escapeCell(url)}`);
    }
  }

  return lines;
}

function renderCountTable(rows: BenchmarkRow[]): string[] {
  const lines = [
    "## 计数差集",
    "",
    "| 工具 | 指标 | 竞品 | 我方 | 差 | 结论 | 依据 |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  ];

  if (rows.length === 0) {
    lines.push("| （无） | — | — | — | — | — | — |");
    return lines;
  }

  for (const row of rows) {
    const delta = row.delta === null ? "—" : formatCount(row.delta);
    lines.push(
      `| ${escapeCell(row.toolName)} | ${metricHeading(row.metric)} | ${formatCount(row.metric.competitor)} | ${formatCount(row.ours)} | ${delta} | ${VERDICT_LABELS[row.metric.verdict]} | ${escapeCell(row.metric.verdictNote)} |`,
    );
  }

  return lines;
}

function renderCandidateSection(rows: BenchmarkRow[]): string[] | null {
  const withCandidates = rows.filter((row) => row.candidates.length > 0);
  if (withCandidates.length === 0) return null;

  const lines = [
    "## 规模口径候选",
    "",
    "| 指标 | 口径 | 数量 |",
    "| --- | --- | --- |",
  ];

  for (const row of withCandidates) {
    for (const candidate of row.candidates) {
      lines.push(
        `| ${metricHeading(row.metric)} | ${escapeCell(candidate.label)} | ${formatCount(candidate.count)} |`,
      );
    }
  }

  return lines;
}

interface FeatureRow {
  label: string;
  cells: string[];
}

function buildFeatureRows(spec: BenchmarkSpec): FeatureRow[] {
  const statusByToolAndFeature = new Map<string, BenchmarkFeature["status"]>();
  const labelById = new Map<string, string>();
  const order: string[] = [];

  for (const feature of spec.features) {
    statusByToolAndFeature.set(`${feature.toolId}\0${feature.id}`, feature.status);
    if (!labelById.has(feature.id)) {
      labelById.set(feature.id, feature.label);
      order.push(feature.id);
    }
  }

  return order.map((id) => ({
    label: labelById.get(id) ?? id,
    cells: spec.tools.map((tool) => {
      const status = statusByToolAndFeature.get(`${tool.id}\0${id}`);
      return status === undefined ? "—" : FEATURE_STATUS_LABELS[status];
    }),
  }));
}

function renderFeatureSection(spec: BenchmarkSpec): string[] {
  const featureRows = buildFeatureRows(spec);
  const header = ["功能", ...spec.tools.map((tool) => escapeCell(tool.name))];
  const lines = [
    "## 功能差集",
    "",
    `| ${header.join(" | ")} |`,
    `| ${header.map(() => "---").join(" | ")} |`,
  ];

  if (featureRows.length === 0) {
    lines.push(`| （无） |${spec.tools.map(() => " — |").join("")}`);
    return lines;
  }

  for (const featureRow of featureRows) {
    lines.push(`| ${escapeCell(featureRow.label)} | ${featureRow.cells.join(" | ")} |`);
  }

  return lines;
}

function renderListSection(title: string, items: string[]): string[] {
  const lines = [title, ""];
  if (items.length === 0) lines.push("- （无）");
  for (const item of items) lines.push(`- ${item}`);
  return lines;
}

export function renderBenchmarkReport(
  spec: BenchmarkSpec,
  rows: BenchmarkRow[],
  meta: { placesSnapshot: string; progressSnapshot: string },
): string {
  const lines: string[] = [
    `# 竞品数据差集报告（${escapeCell(spec.collectedAt)}）`,
    "",
    ...renderEvidenceSection(spec),
    "",
    ...renderCountTable(rows),
  ];

  const candidateSection = renderCandidateSection(rows);
  if (candidateSection !== null) lines.push("", ...candidateSection);

  lines.push(
    "",
    ...renderFeatureSection(spec),
    "",
    ...renderListSection(
      "## 字段缺口",
      spec.fieldGaps.map((gap) => `${escapeCell(gap.label)}：${escapeCell(gap.detail)}`),
    ),
    "",
    ...renderListSection(
      "## 可取证改进",
      spec.remediations.map(
        (remediation) =>
          `${escapeCell(remediation.gap)}：${escapeCell(remediation.suggestion)}（来源：${escapeCell(remediation.source)}）`,
      ),
    ),
    "",
    "## 复现",
    "",
    "- `npm run bench`",
    `- places snapshot ${escapeCell(meta.placesSnapshot)}, progress snapshot ${escapeCell(meta.progressSnapshot)}`,
  );

  return `${lines.join("\n")}\n`;
}
