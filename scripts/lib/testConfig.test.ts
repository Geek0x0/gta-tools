import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("../../vitest.config.ts", import.meta.url), "utf8");

describe("vitest configuration", () => {
  it("runs node tests in unit and tsx tests in jsdom", () => {
    expect(src).toContain('name: "unit"');
    expect(src).toContain('environment: "node"');
    expect(src).toContain('name: "dom"');
    expect(src).toContain('environment: "jsdom"');
    expect(src).toContain('"src/**/*.test.tsx"');
  });

  it("enforces coverage thresholds", () => {
    for (const needle of ["provider: \"v8\"", "statements: 69", "branches: 66", "functions: 64", "lines: 71"]) {
      expect(src).toContain(needle);
    }
  });
});
