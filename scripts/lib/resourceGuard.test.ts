import { describe, expect, it } from "vitest";
import {
  BLOCKED_EXTENSIONS,
  BLOCKED_PREFIXES,
  LARGE_FILE_LIMIT,
  checkResources,
  parseGitBlobSize,
} from "./resourceGuard.ts";
import type { ResourceFile } from "./resourceGuard.ts";

const SMALL = 1024;
const MIB = 1_048_576;

function file(path: string, size = SMALL): ResourceFile {
  return { path, size };
}

function hasErrorFor(errors: string[], path: string): boolean {
  return errors.some((error) => error.includes(path));
}

describe("checkResources", () => {
  it("pins the resource limits and blocked sets", () => {
    expect(LARGE_FILE_LIMIT).toBe(1_048_576);
    expect(BLOCKED_PREFIXES).toEqual([
      "public/img/",
      "public/tiles-aerial/",
      "dist/",
      ".cache/",
    ]);

    for (const extension of [
      ".pmtiles",
      ".png",
      ".jpg",
      ".jpeg",
      ".webp",
      ".gif",
      ".avif",
      ".svg",
      ".ico",
      ".bmp",
      ".tif",
      ".tiff",
      ".woff",
      ".woff2",
      ".ttf",
      ".otf",
      ".mp4",
      ".webm",
      ".mp3",
      ".wav",
      ".ogg",
    ]) {
      expect(BLOCKED_EXTENSIONS, `missing blocked extension: ${extension}`).toContain(extension);
    }
    for (const extension of BLOCKED_EXTENSIONS) {
      expect(extension).toBe(extension.toLowerCase());
      expect(extension.startsWith(".")).toBe(true);
    }
  });

  it("blocks generated resource prefixes", () => {
    const paths = [
      "public/img/a.webp",
      "public/tiles-aerial/0/0.jpg",
      "dist/client/index.html",
      ".cache/foo",
    ];

    const errors = checkResources(paths.map((path) => file(path)));

    expect(errors).toHaveLength(paths.length);
    for (const path of paths) expect(hasErrorFor(errors, path), `not blocked: ${path}`).toBe(true);
  });

  it("blocks blocked extensions case-insensitively", () => {
    const paths = [
      "assets/archive.pmtiles",
      "assets/photo.PNG",
      "assets/photo.Jpg",
      "assets/photo.JPEG",
      "assets/photo.WebP",
      "assets/anim.GIF",
      "assets/photo.AVIF",
      "assets/icon.SVG",
      "assets/font.WOFF2",
      "assets/clip.MP4",
    ];

    const errors = checkResources(paths.map((path) => file(path)));

    expect(errors).toHaveLength(paths.length);
    for (const path of paths) expect(hasErrorFor(errors, path), `not blocked: ${path}`).toBe(true);
  });

  it("allowlists committed data and fixed spec archives before blocks and size", () => {
    const errors = checkResources([
      // 3.6 MiB of committed source-of-truth data.
      file("public/data/places.json", Math.round(3.6 * MIB)),
      file("public/data/vehicles.json", Math.round(2 * MIB)),
      file("scripts/spec/asset-manifest.json", Math.round(2 * MIB)),
      file("scripts/spec/gtavimap-2026-12-16.zip", Math.round(2 * MIB)),
      // Frozen vice atlas source snapshot, 1,126,553 bytes on disk (> 1 MiB).
      file("scripts/spec/vice-atlas-cars.json", 1_126_553),
      // Only tracked .svg, and it is allowlisted despite the blocked extension.
      file("public/favicon.svg", SMALL),
    ]);

    expect(errors).toEqual([]);
  });

  it("allows screenshot baselines only under the e2e screenshot directory", () => {
    expect(checkResources([file("tests/e2e/__screenshots__/desktop/visual.spec.ts/route.png")])).toEqual([]);
    expect(checkResources([file("tests/other/visual.png")])).toHaveLength(1);
    expect(checkResources([file("public/img/visual.png")])).toHaveLength(1);
  });

  it("still blocks large non-baseline files", () => {
    expect(checkResources([file("assets/archive.bin", LARGE_FILE_LIMIT + 1)])).toHaveLength(1);
  });

  it("allows small files and blocks oversized arbitrary files", () => {
    expect(checkResources([file("README.md", SMALL)])).toEqual([]);
    expect(checkResources([file("assets/notes.bin", LARGE_FILE_LIMIT)])).toEqual([]);

    const oversized = checkResources([file("assets/notes.bin", LARGE_FILE_LIMIT + 1)]);
    expect(oversized).toHaveLength(1);
    expect(oversized[0]).toContain("assets/notes.bin");
    expect(oversized[0]).toContain(String(LARGE_FILE_LIMIT));
  });

  it("returns multiple path-specific violations and never throws on empty input", () => {
    expect(checkResources([])).toEqual([]);

    const errors = checkResources([
      file("public/img/a.webp"),
      file("assets/notes.bin", LARGE_FILE_LIMIT + 1),
      file("assets/clip.mp4"),
      file("README.md", SMALL),
    ]);

    expect(errors).toHaveLength(3);
    expect(hasErrorFor(errors, "public/img/a.webp")).toBe(true);
    expect(hasErrorFor(errors, "assets/notes.bin")).toBe(true);
    expect(hasErrorFor(errors, "assets/clip.mp4")).toBe(true);
    expect(errors.some((error) => error.includes("README.md"))).toBe(false);
  });

  it("matches POSIX paths regardless of separator style", () => {
    expect(checkResources([file("public\\img\\a.webp")])).toHaveLength(1);
    expect(checkResources([file("./public/data/places.json", 4 * MIB)])).toEqual([]);
  });
});

describe("parseGitBlobSize", () => {
  it("parses git cat-file -s output", () => {
    expect(parseGitBlobSize("12\n")).toBe(12);
    expect(parseGitBlobSize("0")).toBe(0);
    expect(parseGitBlobSize(" 1048576 \n")).toBe(1_048_576);
  });

  it("fails closed for any value that is not a non-negative safe integer", () => {
    for (const stdout of [
      "",
      "\n",
      "abc",
      "12.5",
      "-1",
      "1e6",
      "NaN",
      "Infinity",
      "12 34",
      // Beyond Number.MAX_SAFE_INTEGER.
      "9007199254740993",
    ]) {
      expect(() => parseGitBlobSize(stdout), `accepted: ${JSON.stringify(stdout)}`).toThrow(
        /invalid git blob size/i,
      );
    }
  });
});
