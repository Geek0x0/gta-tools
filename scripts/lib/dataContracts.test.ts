import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
async function data<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(join(root, "public/data", name), "utf8")) as T;
}

describe("committed data contracts", () => {
  it("regions have coordinates and zoom bounds", async () => {
    const { regions } = await data<{ regions: { zh: string; x: number; y: number; z0: number }[] }>("regions.json");
    expect(regions.length).toBeGreaterThan(0);
    for (const region of regions) {
      expect(region.zh).toEqual(expect.any(String));
      expect(region.x).toEqual(expect.any(Number));
      expect(region.y).toEqual(expect.any(Number));
      expect(region.z0).toEqual(expect.any(Number));
    }
  });

  it("story chapters are contiguous and have missions", async () => {
    const { chapters } = await data<{ chapters: { n: number; missions: unknown[] }[] }>("story.json");
    expect(chapters.map(({ n }) => n)).toEqual(chapters.map((_, i) => i + 1));
    expect(chapters.every(({ missions }) => missions.length > 0)).toBe(true);
  });

  it("story guide references real chapters and has an ISO date", async () => {
    const story = await data<{ chapters: { n: number }[] }>("story.json");
    const guide = await data<{ updated: string; chapters: { n: number }[] }>("story-guide.json");
    expect(guide.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const storyNumbers = new Set(story.chapters.map(({ n }) => n));
    expect(guide.chapters.length).toBeGreaterThan(0);
    expect(guide.chapters.every(({ n }) => storyNumbers.has(n))).toBe(true);
  });

  it("gangs have named operations", async () => {
    const { gangs } = await data<{ gangs: { ops: { en: string }[] }[] }>("gangs.json");
    const operations = gangs.flatMap(({ ops }) => ops);
    expect(operations.length).toBeGreaterThan(0);
    expect(operations.every(({ en }) => typeof en === "string" && en.length > 0)).toBe(true);
  });

  it("stores and animals are non-empty", async () => {
    const stores = await data<{ stores: unknown[] }>("stores.json");
    const animals = await data<{ animals: unknown[] }>("animals.json");
    expect(stores.stores.length).toBeGreaterThan(0);
    expect(animals.animals.length).toBeGreaterThan(0);
  });

  it("asset manifest lists exactly the committed data files", async () => {
    const raw = JSON.parse(await readFile(join(root, "scripts/spec/asset-manifest.json"), "utf8")) as { data: Record<string, string> };
    const actual = (await readdir(join(root, "public/data"))).filter((name) => name.endsWith(".json")).sort();
    expect(Object.keys(raw.data).sort()).toEqual(actual);
  });
});
