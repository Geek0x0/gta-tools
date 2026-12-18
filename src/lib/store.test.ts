import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  exportJson,
  getStorageError,
  importJson,
  pruneProgress,
  reset,
  setOwnedMany,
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
  });
  afterEach(() => vi.unstubAllGlobals());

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
