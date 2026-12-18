import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  exportJson,
  getLastExport,
  getStorageError,
  importJson,
  markExported,
  parseImport,
  pruneProgress,
  reset,
  setOwnedMany,
  setPlatinumManual,
  toggleFound,
  toggleOwned,
  useProgress,
  useStorageError,
} from "./store";

function stubMemoryStorage(data = new Map<string, string>()) {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
  return data;
}

describe("progress store", () => {
  beforeEach(() => {
    stubMemoryStorage();
    reset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("persists and clamps platinum manual values", () => {
    setPlatinumManual("story", 2, 1);
    setPlatinumManual("stunts", Number.NaN, 300);
    setPlatinumManual("stunts", 42.9, 300);
    expect(exportJson().platinumManual).toEqual({ story: 1, stunts: 42 });
    expect(JSON.parse(localStorage.getItem("gta-tools:v1")!).platinumManual).toEqual({ story: 1, stunts: 42 });
  });

  it("exports optional manual values and merges by per-id max", () => {
    setPlatinumManual("story", 0, 1);
    setPlatinumManual("stunts", 40, 300);
    const exported = exportJson();
    expect(exported.platinumManual).toEqual({ story: 0, stunts: 40 });
    expect(importJson({ ...exported, platinumManual: { story: 1, stunts: 12 } }, "merge").ok).toBe(true);
    expect(exportJson().platinumManual).toEqual({ story: 1, stunts: 40 });
  });

  it("accepts legacy exports without platinumManual and rejects bad values", () => {
    expect(importJson({ app: "gta-tools", version: 1, found: [], owned: [] }, "replace").ok).toBe(true);
    expect(exportJson().platinumManual).toBeUndefined();
    expect(
      parseImport({ app: "gta-tools", version: 1, found: [], owned: [], platinumManual: { a: -1 } }),
    ).toBeNull();
    expect(
      parseImport({ app: "gta-tools", version: 1, found: [], owned: [], platinumManual: { a: "1" } }),
    ).toBeNull();
  });

  it("rejects invalid imports without changing state", () => {
    reset();
    toggleFound("a");
    const bad = [
      null,
      "x",
      { app: "other", version: 1, found: [], owned: [] },
      { app: "gta-tools", version: 2, found: [], owned: [] },
      { app: "gta-tools", version: 1, found: [1], owned: [] },
      { app: "gta-tools", version: 1, found: [] },
    ];
    for (const b of bad) expect(importJson(b)).toEqual({ ok: false, reason: "invalid" });
    expect(exportJson().found).toEqual(["a"]);
  });

  it("replaces found and owned on a valid import", () => {
    reset();
    toggleOwned("o1");
    expect(importJson({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o2"] })).toEqual({ ok: true });
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o2"] });
  });

  it("dedupes found and owned on import", () => {
    reset();
    expect(importJson({ app: "gta-tools", version: 1, found: ["f1", "f1"], owned: ["o1", "o1"] })).toEqual({ ok: true });
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] });
  });

  it("dedupes found and owned on load", async () => {
    const data = stubMemoryStorage();
    data.set("gta-tools:v1", JSON.stringify({ found: ["f1", "f1"], owned: ["o1", "o1"], cats: ["c", "c"] }));
    vi.resetModules();
    const s = await import("./store");
    expect(s.exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] });
  });

  it("normalizes manual values on load: drops invalid/unknown and clamps over-target", async () => {
    const data = stubMemoryStorage();
    data.set(
      "gta-tools:v1",
      JSON.stringify({ platinumManual: { story: 9, stunts: 42.9, ghost: 5, bad: -1, worse: "1" } }),
    );
    vi.resetModules();
    const s = await import("./store");
    expect(s.exportJson()).toEqual({
      app: "gta-tools",
      version: 1,
      found: [],
      owned: [],
      platinumManual: { story: 1, stunts: 42 },
    });
  });

  it("clamps over-target manual values on import and export", () => {
    expect(
      importJson({
        app: "gta-tools",
        version: 1,
        found: [],
        owned: [],
        platinumManual: { story: 999, stunts: 1e12 },
      }),
    ).toEqual({ ok: true });
    expect(exportJson().platinumManual).toEqual({ story: 1, stunts: 300 });
    expect(JSON.parse(localStorage.getItem("gta-tools:v1")!).platinumManual).toEqual({ story: 1, stunts: 300 });
  });

  it("drops unknown manual ids on import", () => {
    expect(
      importJson({
        app: "gta-tools",
        version: 1,
        found: [],
        owned: [],
        platinumManual: { story: 1, ghost: 5 },
      }),
    ).toEqual({ ok: true });
    expect(exportJson().platinumManual).toEqual({ story: 1 });
  });

  it("floors decimal manual values on import", () => {
    expect(
      importJson({
        app: "gta-tools",
        version: 1,
        found: [],
        owned: [],
        platinumManual: { stunts: 42.9 },
      }),
    ).toEqual({ ok: true });
    expect(exportJson().platinumManual).toEqual({ stunts: 42 });
  });

  it("rejects arrays and non-plain manual objects on import", () => {
    const base = { app: "gta-tools", version: 1, found: [], owned: [] };
    for (const platinumManual of [[], new Date(), Object.create({ x: 1 })]) {
      expect(parseImport({ ...base, platinumManual })).toBeNull();
    }
  });

  it("replace import overwrites existing manual values and merge keeps per-id max", () => {
    importJson({
      app: "gta-tools",
      version: 1,
      found: [],
      owned: [],
      platinumManual: { story: 1, stunts: 20 },
    });
    expect(
      importJson({
        app: "gta-tools",
        version: 1,
        found: [],
        owned: [],
        platinumManual: { stunts: 10 },
      }),
    ).toEqual({ ok: true });
    expect(exportJson().platinumManual).toEqual({ stunts: 10 });

    expect(
      importJson(
        {
          app: "gta-tools",
          version: 1,
          found: [],
          owned: [],
          platinumManual: { story: 0, stunts: 15 },
        },
        "merge",
      ),
    ).toEqual({ ok: true });
    expect(exportJson().platinumManual).toEqual({ story: 0, stunts: 15 });
  });

  it("reports storage failures and clears them after a successful write", () => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(reset()).toBe(false);
    expect(toggleFound("f1")).toBe(false);
    expect(getStorageError()).toContain("quota");
    expect(importJson({ app: "gta-tools", version: 1, found: ["f1", "f1"], owned: ["o1", "o1"] })).toEqual({
      ok: false,
      reason: "storage",
    });
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] });

    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
    expect(toggleFound("f2")).toBe(true);
    expect(getStorageError()).toBeNull();
  });

  it("prunes unknown ids from current state", () => {
    reset();
    expect(importJson({ app: "gta-tools", version: 1, found: ["k1", "bad"], owned: ["o1", "bad"] })).toEqual({
      ok: true,
    });
    expect(pruneProgress(new Set(["k1"]), new Set(["o1"]))).toBe(true);
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["k1"], owned: ["o1"] });
  });

  it("provides server snapshots for progress and storage error hooks", () => {
    stubMemoryStorage();
    reset();
    toggleFound("f1");
    function Probe() {
      const progress = useProgress();
      const error = useStorageError();
      return createElement("div", null, `${progress.found.join(",")}|${error ?? "ok"}`);
    }
    expect(renderToStaticMarkup(createElement(Probe))).toBe("<div>f1|ok</div>");

    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(toggleFound("f2")).toBe(false);
    expect(renderToStaticMarkup(createElement(Probe))).toBe("<div>f1,f2|quota</div>");

    stubMemoryStorage();
    reset();
  });
});

describe("progress store bulk owned", () => {
  beforeEach(() => {
    stubMemoryStorage();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sets and clears many owned ids without duplicates and leaves found untouched", () => {
    reset();
    toggleFound("f1");
    toggleOwned("a");
    setOwnedMany(["a", "b", "b"], true);
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f1"], owned: ["a", "b"] });
    setOwnedMany(["a", "c"], false);
    expect(exportJson().owned).toEqual(["b"]);
  });
});

describe("progress store cross-tab sync", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reloads from localStorage on a storage event for its key", async () => {
    const data = new Map<string, string>();
    const handlers: ((e: { key: string | null }) => void)[] = [];
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
    vi.stubGlobal("window", { addEventListener: (_: string, h: (e: { key: string | null }) => void) => handlers.push(h) });
    vi.resetModules();
    const s = await import("./store");
    s.toggleFound("mine");
    data.set("gta-tools:v1", JSON.stringify({ found: ["other"], owned: [] }));
    handlers.forEach((h) => h({ key: "unrelated" }));
    expect(s.exportJson().found).toEqual(["mine"]);
    handlers.forEach((h) => h({ key: "gta-tools:v1" }));
    expect(s.exportJson().found).toEqual(["other"]);
    s.toggleFound("next");
    expect(JSON.parse(data.get("gta-tools:v1")!).found).toEqual(["other", "next"]);
  });
});

describe("progress import modes and backup status", () => {
  beforeEach(() => {
    stubMemoryStorage();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("parseImport accepts valid payloads, dedupes, and rejects invalid shapes", () => {
    expect(parseImport({ app: "gta-tools", version: 1, found: ["a", "a"], owned: ["o1", "o1"] })).toEqual({
      app: "gta-tools",
      version: 1,
      found: ["a"],
      owned: ["o1"],
      platinumManual: {},
    });
    const bad = [
      null,
      "x",
      { app: "other", version: 1, found: [], owned: [] },
      { app: "gta-tools", version: 2, found: [], owned: [] },
      { app: "gta-tools", version: 1, found: [1], owned: [] },
      { app: "gta-tools", version: 1, found: [] },
    ];
    for (const b of bad) expect(parseImport(b)).toBeNull();
  });

  it("merge import unions current and incoming arrays preserving first-seen order", () => {
    reset();
    importJson({ app: "gta-tools", version: 1, found: ["f0", "f1"], owned: ["o0"] });
    expect(
      importJson({ app: "gta-tools", version: 1, found: ["f1", "f2", "f2"], owned: ["o0", "o1"] }, "merge"),
    ).toEqual({ ok: true });
    expect(exportJson()).toEqual({
      app: "gta-tools",
      version: 1,
      found: ["f0", "f1", "f2"],
      owned: ["o0", "o1"],
    });

    expect(importJson({ app: "gta-tools", version: 1, found: ["f9"], owned: ["o9"] }, "replace")).toEqual({
      ok: true,
    });
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f9"], owned: ["o9"] });

    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] }, "merge");
    expect(importJson({ app: "gta-tools", version: 1, found: ["f3"], owned: ["o3"] })).toEqual({ ok: true });
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f3"], owned: ["o3"] });
  });

  it("merge import reports storage failure without claiming success", () => {
    reset();
    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(
      importJson({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] }, "merge"),
    ).toEqual({ ok: false, reason: "storage" });
    expect(getStorageError()).toContain("quota");
    expect(exportJson()).toEqual({
      app: "gta-tools",
      version: 1,
      found: ["f0", "f1"],
      owned: ["o0", "o1"],
    });
  });

  it("round-trips the last export timestamp and returns null on storage failure", () => {
    const data = stubMemoryStorage();
    expect(getLastExport()).toBeNull();
    const ts = markExported();
    expect(ts).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(data.get("gta-tools:last-export")).toBe(ts);
    expect(getLastExport()).toBe(ts);

    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(markExported()).toBeNull();
    expect(getLastExport()).toBeNull();
  });
});
