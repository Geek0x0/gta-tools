import { afterEach, describe, expect, it, vi } from "vitest";
import { exportJson, importJson, reset, setOwnedMany, toggleFound, toggleOwned } from "./store";

describe("progress store", () => {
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
    for (const b of bad) expect(importJson(b)).toBe(false);
    expect(exportJson().found).toEqual(["a"]);
  });

  it("replaces found and owned on a valid import", () => {
    reset();
    toggleOwned("o1");
    expect(importJson({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o2"] })).toBe(true);
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o2"] });
  });
});

describe("progress store bulk owned", () => {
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
