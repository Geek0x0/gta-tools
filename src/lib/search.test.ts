import { describe, expect, it } from "vitest";
import type { SearchDoc, SearchIndexData } from "../data/types";
import { decodeSearchIndex, normalizeSearchText, searchEntries } from "./search";

const doc = (
  type: SearchDoc[0], name: string, en = "", group = "", route = `/${type}`, aliases = "",
): SearchDoc => [type, name, en, group, route, aliases];

describe("normalizeSearchText", () => {
  it("keeps CJK and removes case, accents, whitespace, punctuation, and symbols", () => {
    expect(normalizeSearchText("  Ｐ－９９６ ")).toBe("p996");
    expect(normalizeSearchText("$250,000")).toBe("250000");
    expect(normalizeSearchText("Café 女妖")).toBe("cafe女妖");
    expect(normalizeSearchText("P-996 Lazer")).toBe("p996lazer");
  });
});

describe("decodeSearchIndex", () => {
  it("joins all searchable fields into one normalized haystack", () => {
    const data: SearchIndexData = {
      version: 1,
      snapshot: "2026-12-16",
      docs: [doc("v", "女妖", "Banshee", "载具", "/catalog/vehicles?item=v1", "Banshee 900R")],
    };
    expect(decodeSearchIndex(data)[0].hay).toBe("女妖banshee载具banshee900r");
  });
});

describe("searchEntries", () => {
  const entries = decodeSearchIndex({
    version: 1,
    snapshot: "2026-12-16",
    docs: [
      doc("p", "女妖", "Banshee", "载具"),
      doc("p", "女妖改装版", "Banshee 900R", "载具"),
      doc("v", "女妖", "Banshee", "载具"),
      doc("c", "女妖", "Banshee", "分类"),
    ],
  });

  it("returns nothing for empty input and ranks prefix before substring", () => {
    expect(searchEntries(entries, "")).toEqual([]);
    expect(searchEntries(entries, "女妖").map((hit) => hit.entry.type)).toEqual(["p", "c", "v", "p"]);
  });

  it("scores a prefix before a substring", () => {
    const prefix = decodeSearchIndex({
      version: 1,
      snapshot: "2026-12-16",
      docs: [doc("v", "Banshee", "", "载具"), doc("v", "女妖", "Banshee", "载具")],
    });
    expect(searchEntries(prefix, "banshee").map((hit) => hit.score)).toEqual([0, 1]);
  });

  it("caps each type at 8 and the total at 30", () => {
    const many = decodeSearchIndex({
      version: 1,
      snapshot: "2026-12-16",
      docs: [
        ...Array.from({ length: 10 }, (_, i) => doc("p", `目标${i}`)),
        ...Array.from({ length: 10 }, (_, i) => doc("c", `目标${i}`)),
        ...Array.from({ length: 10 }, (_, i) => doc("l", `目标${i}`)),
        ...Array.from({ length: 10 }, (_, i) => doc("v", `目标${i}`)),
      ],
    });
    const hits = searchEntries(many, "目标");
    expect(hits).toHaveLength(30);
    expect(hits.filter((hit) => hit.entry.type === "p")).toHaveLength(8);
    expect(hits.filter((hit) => hit.entry.type === "c")).toHaveLength(8);
    expect(hits.filter((hit) => hit.entry.type === "l")).toHaveLength(8);
    expect(hits.filter((hit) => hit.entry.type === "v")).toHaveLength(6);
  });
});
