import { describe, expect, it } from "vitest";
import { runResourceGuard } from "./resourceGuardCli.ts";

describe("runResourceGuard", () => {
  it("reports blocked PNG and returns 1", () => {
    const errors: string[] = [];
    const code = runResourceGuard({
      root: ".",
      staged: false,
      git: (args) => args[0] === "ls-files" ? "a.json\0b.png\0" : "2",
      stat: () => 2,
      io: { log: () => {}, error: (message) => errors.push(message) },
    });

    expect(code).toBe(1);
    expect(errors).toEqual(["b.png: generated or binary asset type is never committed (.png)"]);
  });

  it("uses only cached staged paths and falls back to stat when cat-file fails", () => {
    const calls: string[][] = [];
    const statPaths: string[] = [];
    const errors: string[] = [];
    const code = runResourceGuard({
      root: "/repo",
      staged: true,
      git: (args) => {
        calls.push(args);
        if (args[0] === "diff") return "large.json\0";
        throw new Error("unavailable");
      },
      stat: (path) => {
        statPaths.push(path);
        return 1_048_577;
      },
      io: { log: () => {}, error: (message) => errors.push(message) },
    });

    expect(code).toBe(1);
    expect(calls[0]).toEqual(["diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR"]);
    expect(calls.some(([command]) => command === "ls-files")).toBe(false);
    expect(calls).toContainEqual(["cat-file", "-s", ":large.json"]);
    expect(statPaths).toEqual(["/repo/large.json"]);
    expect(errors).toEqual(["large.json: 1048577 bytes exceeds the 1048576 byte commit limit"]);
  });
});
