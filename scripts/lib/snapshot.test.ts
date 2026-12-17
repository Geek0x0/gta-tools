import { createHash } from "node:crypto";
import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { readSnapshotArchive } from "./snapshot.ts";

describe("readSnapshotArchive", () => {
  const zip = zipSync({ "data/a.json": strToU8("[]") });
  const sha = createHash("sha256").update(zip).digest("hex");

  it("verifies sha and returns decoded files", () => {
    const files = readSnapshotArchive(zip, sha);
    expect(new TextDecoder().decode(files["data/a.json"])).toBe("[]");
  });

  it("throws on sha mismatch", () => {
    expect(() => readSnapshotArchive(zip, "0".repeat(64))).toThrow(/sha256/i);
  });
});
