import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { importArgs, preflightImport, REQUIRED_INPUTS } from "./importPreflight.ts";

const roots: string[] = [];
async function tempRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "import-preflight-"));
  roots.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("import preflight", () => {
  it("reports every missing required input", async () => {
    const root = await tempRoot();
    expect(preflightImport(root)).toEqual(
      REQUIRED_INPUTS.map((input) => `missing required import input: ${input}`),
    );
  });

  it("passes when all required inputs exist", async () => {
    const root = await tempRoot();
    for (const input of REQUIRED_INPUTS) {
      const path = join(root, input);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, "");
    }
    expect(preflightImport(root)).toEqual([]);
  });

  it("parses --help and leaves unknown flags alone", () => {
    expect(importArgs(["--help"])).toEqual({ help: true });
    expect(importArgs(["--unknown"])).toEqual({ help: false });
  });
});
