import { describe, expect, it } from "vitest";
import type { PlaceGroup, PlacePoint } from "../../src/data/types.ts";
import { buildGangs } from "./gangs.ts";
import type { RawGangOp } from "./gangs.ts";
import { buildTextDict, joaat } from "./text.ts";

const groups: PlaceGroup[] = [
  {
    id: "illegal_operations",
    en: "Illegal Operations",
    zh: "非法行动",
    color: "#000000",
    defaultOn: false,
    categories: [
      { id: "kf", en: "The Kingfishers", zh: "翠鸟帮", count: 1, track: false },
      { id: "cu", en: "Cubans", zh: "古巴帮", count: 1, track: false },
    ],
  },
];

function point(k: string, c: string, n: string, e?: string): PlacePoint {
  return { k, c, n, x: 0, y: 0, s: "gtavimap", ...(e ? { e } : {}) };
}

const points = [
  point("p1", "kf", "日出房车营地", "Sunrise RV Park"),
  point("p2", "cu", "Cigar Import"),
  point("p3", "other", "Backroom Weed Front"),
];

const dict = buildTextDict([["h", "Criminals"]], [
  ["h", "独立团伙"],
  [joaat("OP_NAME"), "行动名称"],
  [joaat("OP_DESC"), "行动描述"],
]);

function op(id: string, name: string, filter: string, extra: Partial<RawGangOp> = {}): RawGangOp {
  return { id, name, description: `desc ${id}`, filter, ...extra };
}

describe("buildGangs", () => {
  const data = buildGangs(
    [
      op("a", "Sunrise RV Park", "Kingfishers", {
        labels: { name: "OP_NAME", description: "OP_DESC" },
        counters: [{ label: "Successful Hits" }, { label: "Key Valuables Found", maxValue: 3 }],
      }),
      op("b", "Cigar Import Front", "Cubans"),
      op("c", "Backroom Weed Front", "Criminals"),
    ],
    groups,
    points,
    { placeAliases: { "Cigar Import Front": "Cigar Import" } },
    dict,
  );

  it("groups by gang in first-seen order with zh from category (ignoring a leading The) or dictionary", () => {
    expect(data.gangs.map((g) => [g.en, g.zh])).toEqual([
      ["Kingfishers", "翠鸟帮"],
      ["Cubans", "古巴帮"],
      ["Criminals", "独立团伙"],
    ]);
  });

  it("uses label text when unique and falls back to English", () => {
    expect(data.gangs[0].ops[0]).toMatchObject({ zh: "行动名称", desc: "行动描述", en: "Sunrise RV Park" });
    expect(data.gangs[1].ops[0]).toMatchObject({ zh: "Cigar Import Front", desc: "desc b" });
  });

  it("matches places by English name, alias, and only in the gang categories", () => {
    expect(data.gangs[0].ops[0].place).toBe("p1");
    expect(data.gangs[1].ops[0].place).toBe("p2");
    expect(data.gangs[2].ops[0].place).toBeNull();
  });

  it("reads valuables from the right counter", () => {
    expect(data.gangs[0].ops[0].valuables).toBe(3);
    expect(data.gangs[1].ops[0].valuables).toBeNull();
  });
});
