import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { markerContent, markerPath } from "./sourceMarkers.ts";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function makeRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "gta-markers-"));
  roots.push(root);
  return root;
}

describe("sourceMarkers", () => {
  it("maps public directories to markers under .cache/source-markers", async () => {
    const root = await makeRoot();
    const cacheDir = join(root, ".cache");
    const publicRoot = join(root, "public");

    expect(markerPath(cacheDir, publicRoot, join(publicRoot, "img", "vehicles"))).toBe(
      join(cacheDir, "source-markers", "img", "vehicles.source"),
    );
    expect(markerPath(cacheDir, publicRoot, join(publicRoot, "tiles-aerial"))).toBe(
      join(cacheDir, "source-markers", "tiles-aerial.source"),
    );
  });

  it("rejects paths escaping the public root", async () => {
    const root = await makeRoot();
    const cacheDir = join(root, ".cache");
    const publicRoot = join(root, "public");

    expect(() => markerPath(cacheDir, publicRoot, join(publicRoot, "..", "outside"))).toThrow();
    expect(() => markerPath(cacheDir, publicRoot, join(root, "public-other"))).toThrow();
    expect(() => markerPath(cacheDir, publicRoot, "/etc")).toThrow();
  });

  it("formats marker content as sha and count lines", () => {
    expect(markerContent("abc123", 42)).toBe("abc123\n42\n");
  });
});
