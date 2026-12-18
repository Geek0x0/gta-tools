import { describe, expect, it } from "vitest";
import { runResourceGuard } from "./resourceGuardCli.ts";
describe("runResourceGuard", () => {
  it("reports blocked PNG and returns 1", () => { const errors: string[] = []; const code = runResourceGuard({ root: ".", staged: false, git: (args) => args[0] === "ls-files" ? "a.json\0b.png\0" : "2", stat: () => 2, io: { log: () => {}, error: (m) => errors.push(m) } }); expect(code).toBe(1); expect(errors).toEqual(["b.png: generated or binary asset type is never committed (.png)"]); });
  it("uses cached diff for staged paths and falls back to stat when cat-file fails", () => { const calls: string[][] = []; const errors: string[] = []; const code = runResourceGuard({ root: ".", staged: true, git: (args) => { calls.push(args); if (args[0] === "diff") return "a.json\0"; throw new Error("unavailable"); }, stat: () => 10, io: { log: () => {}, error: (m) => errors.push(m) } }); expect(code).toBe(0); expect(calls[0]).toContain("--cached"); expect(calls.some((a) => a[0] === "cat-file")).toBe(true); expect(errors).toEqual([]); });
});
