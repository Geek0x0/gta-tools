import { describe, expect, it } from "vitest";
import { buildRegions, buildStory } from "./story.ts";
import { buildTextDict, joaat } from "./text.ts";

const dict = buildTextDict([], [
  [joaat("M1_NAME"), "第一个任务"],
  ["h1", "前往码头"],
  ["h2", "甲"],
  ["h2", "乙"],
  ["regionkey", "海滩区"],
]);

const recap = [
  { id: "M_One", name: "One", description: "d1", filter: "Chapter 1", labels: { name: "M1_NAME" } },
  { id: "m_two", name: "Two", description: "d2", filter: "Chapter 2" },
  { id: "M_Three", name: "Three", description: "d3", filter: "Chapter 1" },
];

describe("buildStory", () => {
  const out = buildStory(
    [
      { chapter: null },
      { chapter: 1, chapter_name: "Start" },
      { chapter: 2, chapter_name: "Middle" },
      { chapter: 1, chapter_name: "Ignored" },
    ],
    [
      {
        root: "m_one",
        lines: [
          { hash: "h1", text: "Go to the pier", kind: "objective" },
          { hash: "h1", text: "Go to the pier", kind: "objective" },
          { hash: "h2", text: "Ambiguous", kind: "objective" },
          { hash: "h3", text: "Don't die", kind: "fail" },
        ],
      },
      { root: "m_two", lines: [{ hash: "h9", text: "Only fail", kind: "fail" }] },
    ],
    recap,
    dict,
  );

  it("groups missions by chapter in first-seen order", () => {
    expect(out.chapters.map((c) => [c.n, c.en, c.missions.map((m) => m.id)])).toEqual([
      [1, "Start", ["M_One", "M_Three"]],
      [2, "Middle", ["m_two"]],
    ]);
  });

  it("uses label text, de-duplicates and splits objectives from fail lines", () => {
    expect(out.chapters[0].missions[0]).toEqual({
      id: "M_One",
      en: "One",
      zh: "第一个任务",
      desc: "d1",
      obj: ["前往码头", "Ambiguous"],
      fail: ["Don't die"],
    });
    expect(out.chapters[1].missions[0].obj).toBeUndefined();
    expect(out.chapters[1].missions[0].fail).toEqual(["Only fail"]);
    expect(out.chapters[0].missions[1].obj).toBeUndefined();
  });

  it("throws for an unexpected chapter filter", () => {
    expect(() => buildStory([], [], [{ ...recap[0], filter: "Prologue" }], dict)).toThrow();
  });
});

describe("buildRegions", () => {
  it("maps zoom limits, importance and zh names", () => {
    const out = buildRegions(
      [
        { key: "regionkey", title: "Beach", x: 10.04, y: 20.06, minZoom: 9, maxZoom: 12, importance: "major" },
        { key: "other", title: "Hills", x: 1, y: 2, minZoom: 5, importance: null },
      ],
      dict,
    );
    expect(out.regions).toEqual([
      { en: "Beach", zh: "海滩区", x: 10, y: 20.1, z0: 2, z1: 5, lv: "major" },
      { en: "Hills", zh: "Hills", x: 1, y: 2, z0: 1 },
    ]);
  });
});
