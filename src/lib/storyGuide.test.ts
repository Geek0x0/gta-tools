import { describe, expect, it } from "vitest";
import type { GuideItem, Mission } from "../data/types.ts";
import { GUIDE_KIND_LABELS, relatedMissions } from "./storyGuide.ts";

const missions: Mission[] = [
  { id: "a", en: "A", zh: "甲", desc: "" },
  { id: "b", en: "B", zh: "乙", desc: "" },
  { id: "c", en: "C", zh: "丙", desc: "" },
];

const item = (ids?: string[]): GuideItem => ({
  id: "x",
  kind: "tip",
  title: "t",
  body: "b",
  missions: ids,
  sources: [{ title: "s", author: "a", noteId: "000000000000000000000000" }],
});

describe("storyGuide helper", () => {
  it("maps every kind to a Chinese label", () => {
    expect(GUIDE_KIND_LABELS).toEqual({
      must: "必做",
      missable: "易错过",
      warning: "注意",
      tip: "技巧",
    });
  });

  it("returns linked missions in story order and ignores unknown ids", () => {
    expect(relatedMissions(item(["c", "missing", "a"]), missions).map((m) => m.id)).toEqual(["a", "c"]);
  });

  it("returns an empty list when an item has no mission links", () => {
    expect(relatedMissions(item(), missions)).toEqual([]);
  });
});
