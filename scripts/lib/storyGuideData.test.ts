import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { StoryData, StoryGuideData } from "../../src/data/types.ts";

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const story = readJson<StoryData>("public/data/story.json");
const guide = readJson<StoryGuideData>("public/data/story-guide.json");
const KINDS = ["must", "missable", "warning", "tip"];

describe("story-guide.json", () => {
  it("has a valid updated date", () => {
    expect(guide.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(guide.updated))).toBe(false);
  });

  it("covers exactly the story chapters in order, each with items", () => {
    expect(guide.chapters.map((c) => c.n)).toEqual(story.chapters.map((c) => c.n));
    for (const chapter of guide.chapters) {
      expect(chapter.items.length).toBeGreaterThan(0);
    }
  });

  it("has unique item ids, valid kinds and non-empty sources", () => {
    const ids = new Set<string>();
    for (const chapter of guide.chapters) {
      for (const item of chapter.items) {
        expect(item.id).toMatch(/^[a-z0-9-]+$/);
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);
        expect(KINDS).toContain(item.kind);
        expect(item.title.trim().length).toBeGreaterThan(0);
        expect(item.body.trim().length).toBeGreaterThan(0);
        expect(item.sources.length).toBeGreaterThan(0);
        for (const source of item.sources) {
          expect(source.title.trim().length).toBeGreaterThan(0);
          expect(source.author.trim().length).toBeGreaterThan(0);
          const hasNoteId = typeof source.noteId === "string" && /^[0-9a-f]{24}$/.test(source.noteId);
          const hasUrl = typeof source.url === "string" && /^https?:\/\/\S+$/.test(source.url);
          expect(hasNoteId || hasUrl, `${item.id}: source needs a valid noteId or url`).toBe(true);
        }
      }
    }
  });

  it("only links missions that exist in the same chapter", () => {
    for (const chapterGuide of guide.chapters) {
      const storyChapter = story.chapters.find((c) => c.n === chapterGuide.n)!;
      const missionIds = new Set(storyChapter.missions.map((m) => m.id));
      for (const item of chapterGuide.items) {
        for (const missionId of item.missions ?? []) {
          expect(missionIds.has(missionId), `${item.id} -> ${missionId}`).toBe(true);
        }
      }
    }
  });

  it("excludes money exploits and save-reload farming instructions", () => {
    const text = guide.chapters.flatMap((c) => c.items.map((i) => `${i.title}\n${i.body}`)).join("\n");
    for (const banned of [
      "刷钱",
      "刷背包",
      "存档复制",
      "免费修车",
      "读档免费修车",
      "出售换启动资金",
      "读档/开回",
      "14,600",
      "14600",
      "$2M",
      "反复刷",
      "下一笔",
    ]) {
      expect(text, `banned phrase: ${banned}`).not.toContain(banned);
    }
  });
});
