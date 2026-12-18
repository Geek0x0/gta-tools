import { describe, expect, it } from "vitest";
import { runVerifyAssets, verifyArgs } from "./verifyAssetsCli.ts";

describe("verify assets CLI", () => {
  it("returns 0 and logs success when there are no errors", async () => {
    const logs: string[] = [];
    const code = await runVerifyAssets(
      "/repo",
      [],
      { log: (message) => logs.push(message), error: () => {} },
      async () => [],
    );
    expect([code, logs]).toEqual([0, ["assets verified"]]);
  });
  it("returns 1 and prints every error", async () => {
    const errors: string[] = [];
    const code = await runVerifyAssets(
      "/repo",
      [],
      { log: () => {}, error: (message) => errors.push(message) },
      async () => ["a", "b"],
    );
    expect([code, errors]).toEqual([1, ["a", "b"]]);
  });
  it("parses --require-dist only as an exact flag", () => {
    expect(verifyArgs(["--require-dist"])).toEqual({ requireDist: true });
    expect(verifyArgs(["--require-dist-extra"])).toEqual({ requireDist: false });
  });
});
