import { describe, expect, it } from "vitest";
import { exportJson, importJson, reset, toggleFound, toggleOwned } from "./store";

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
