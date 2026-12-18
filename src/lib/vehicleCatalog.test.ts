import { describe, expect, it } from "vitest";
import type { Vehicle } from "../data/types";
import {
  cardTags,
  collectionCounts,
  detailTags,
  filterCatalog,
  groupVariants,
  isBase,
  matchesCollectionType,
  modelKey,
  normalizeSearchText,
  searchVehicles,
  vehicleTitle,
} from "./vehicleCatalog";

const car = (overrides: Partial<Vehicle> & Pick<Vehicle, "id" | "en" | "zh" | "cat">): Vehicle => ({
  types: ["跑车"],
  ...overrides,
});

const baseCar = car({
  id: "base-car",
  en: "Base Car",
  zh: "基础车",
  cat: "street",
  types: ["超跑", "跑车"],
  style: "复古",
  catalogRank: 5,
});

const rareVariant = car({
  id: "rare-variant",
  en: "Rare Variant",
  zh: "稀有特别版",
  cat: "rare",
  alsoBase: true,
  base: "Base Car",
  types: ["超跑"],
  catalogRank: 2,
});

const rareOnly = car({
  id: "rare-only",
  en: "Rare Only",
  zh: "稀有车",
  cat: "rare",
  types: ["跑车"],
  catalogRank: 10,
});

const limitedCar = car({
  id: "limited-car",
  en: "Limited Car",
  zh: "限定车",
  cat: "limited",
  types: ["跑车"],
  catalogRank: 1,
});

const eggCar = car({
  id: "egg-car",
  en: "Egg Car",
  zh: "彩蛋车",
  cat: "easter_egg",
  types: ["跑车"],
});

const gangCar = car({
  id: "gang-car",
  en: "Gang Car",
  zh: "帮派车",
  cat: "gang",
  types: ["跑车"],
});

describe("normalizeSearchText", () => {
  it("normalizes NFKD, lowercases and strips diacritics", () => {
    expect(normalizeSearchText("Café '95")).toBe("cafe '95");
    expect(normalizeSearchText("  ÉLITE  ")).toBe("  elite  ");
    expect(normalizeSearchText("")).toBe("");
  });
});

describe("modelKey", () => {
  it("keeps only lowercase ASCII letters and digits", () => {
    expect(modelKey("'95 Grotti Cheetah XL")).toBe("95grotticheetahxl");
    expect(modelKey("Élite—Model_01")).toBe("elitemodel01");
  });
});

describe("isBase", () => {
  it("treats street cars and alsoBase cars as base", () => {
    expect(isBase(baseCar)).toBe(true);
    expect(isBase(rareVariant)).toBe(true);
    expect(isBase(rareOnly)).toBe(false);
  });
});

describe("matchesCollectionType", () => {
  it("handles all, street overlap and direct category matches", () => {
    expect(matchesCollectionType(rareOnly, "all")).toBe(true);
    expect(matchesCollectionType(rareVariant, "street")).toBe(true);
    expect(matchesCollectionType(baseCar, "street")).toBe(true);
    expect(matchesCollectionType(rareOnly, "street")).toBe(false);
    expect(matchesCollectionType(rareVariant, "rare")).toBe(true);
    expect(matchesCollectionType(rareOnly, "limited")).toBe(false);
  });
});

describe("collectionCounts", () => {
  it("returns all six keys and counts alsoBase in both rare and street", () => {
    const counts = collectionCounts([baseCar, rareVariant, rareOnly, limitedCar, eggCar, gangCar]);
    expect(counts).toEqual({
      all: 6,
      rare: 2,
      limited: 1,
      easter_egg: 1,
      gang: 1,
      street: 2,
    });
    expect(Object.keys(counts)).toEqual(["all", "rare", "limited", "easter_egg", "gang", "street"]);
  });

  it("returns zeroes for an empty list", () => {
    expect(collectionCounts([])).toEqual({
      all: 0,
      rare: 0,
      limited: 0,
      easter_egg: 0,
      gang: 0,
      street: 0,
    });
  });
});

describe("vehicleTitle", () => {
  it("uses the special title map", () => {
    const titles: Record<string, string> = {
      "preziosa-cheetah": "限定版猎豹",
      "1010-cheetah": "1010 猎豹",
      "gold-rope-infernus": "金纹炼狱魔",
      "beach-candy-bobcat": "糖果雄猫 XL",
      "class-act-comet": "复古陆上彗星",
    };
    for (const [id, expected] of Object.entries(titles)) {
      expect(vehicleTitle(car({ id, en: id, zh: "源中文名", cat: "rare" }))).toBe(expected);
    }
  });

  it("falls back to zh", () => {
    expect(vehicleTitle(rareOnly)).toBe("稀有车");
  });
});

describe("cardTags", () => {
  it("puts the selected type first when it is in types and appends 普通车 for base cars", () => {
    expect(cardTags(baseCar, "跑车")).toEqual(["跑车", "普通车"]);
  });

  it("uses the first two types when no selected type matches and appends 普通车 once", () => {
    expect(cardTags(baseCar)).toEqual(["超跑", "跑车", "普通车"]);
    expect(cardTags(baseCar, "越野")).toEqual(["超跑", "跑车", "普通车"]);
    expect(cardTags(rareVariant, "超跑")).toEqual(["超跑", "普通车"]);
    expect(cardTags(rareOnly, "跑车")).toEqual(["跑车"]);
  });
});

describe("detailTags", () => {
  it("includes all types, style, collection label and 普通车 for base cars", () => {
    expect(detailTags(rareVariant)).toEqual(["超跑", "稀有", "普通车"]);
    expect(detailTags(baseCar)).toEqual(["超跑", "跑车", "复古", "普通车"]);
    expect(detailTags(rareOnly)).toEqual(["跑车", "稀有"]);
    expect(detailTags(limitedCar)).toEqual(["跑车", "限定"]);
  });
});

describe("searchVehicles", () => {
  const searchable = car({
    id: "alpha",
    en: "Alpha Racer",
    zh: "阿尔法赛车",
    modelZh: "赛车",
    base: "Base Model",
    aliases: ["别名甲"],
    realModel: {
      name: "Porsche 911",
      zh: "保时捷 911",
      aliases: ["Nine Eleven"],
    },
    types: ["跑车"],
    style: "复古",
    cat: "rare",
    loc_zh: "停在海滩旁",
    region: "Vice Beach",
    region_zh: "罪恶海滩",
    area: "Ocean Beach",
    area_zh: "海洋海滩",
    unlock: "完成任务解锁",
    rec: "推荐理由",
    egg: "彩蛋提示",
    findTip: {
      title: "提示标题",
      steps: ["第一步", "第二步"],
      url: "https://example.com/tip",
      mapUrl: "https://example.com/map",
    },
    source: "来源甲",
    catalogRank: 10,
  });

  it("matches English, Chinese, alias, real model, location, unlock and tip fields", () => {
    for (const query of [
      "Alpha Racer",
      "阿尔法赛车",
      "赛车",
      "别名甲",
      "Porsche",
      "保时捷",
      "Nine Eleven",
      "跑车",
      "复古",
      "海滩",
      "罪恶海滩",
      "海洋海滩",
      "Vice Beach",
      "完成任务",
      "推荐理由",
      "彩蛋提示",
      "提示标题",
      "第一步",
      "example.com/map",
      "来源甲",
      "稀有",
    ]) {
      expect(searchVehicles([searchable], query).map((v) => v.id), query).toEqual(["alpha"]);
    }
  });

  it("requires every whitespace-separated term to match", () => {
    expect(searchVehicles([searchable], "alpha 海滩").map((v) => v.id)).toEqual(["alpha"]);
    expect(searchVehicles([searchable], "alpha 不存在")).toEqual([]);
    expect(searchVehicles([searchable], "   ").map((v) => v.id)).toEqual(["alpha"]);
  });

  it("matches base-car collection label 普通车", () => {
    expect(searchVehicles([baseCar, rareVariant, rareOnly], "普通车").map((v) => v.id)).toEqual(["rare-variant", "base-car"]);
  });

  it("prioritizes exact name matches, with base cars above other exact matches", () => {
    const cheetahBase = car({
      id: "cheetah-base",
      en: "Cheetah",
      zh: "猎豹",
      cat: "street",
      types: ["超跑"],
      catalogRank: 50,
    });
    const cheetahEdition = car({
      id: "1010-cheetah",
      en: "1010 Cheetah",
      zh: "1010猎豹",
      cat: "easter_egg",
      types: ["超跑"],
      catalogRank: 60,
    });
    const cheetahClassic = car({
      id: "cheetah-classic",
      en: "Cheetah Classic",
      zh: "经典猎豹",
      cat: "rare",
      types: ["超跑"],
      catalogRank: 1,
    });
    const partial = car({
      id: "other",
      en: "Other Car",
      zh: "其他",
      cat: "rare",
      aliases: ["Cheetah Two"],
      types: ["跑车"],
      catalogRank: 2,
    });

    expect(searchVehicles([partial, cheetahClassic, cheetahEdition, cheetahBase], "cheetah").map((v) => v.id)).toEqual([
      "cheetah-base",
      "1010-cheetah",
      "cheetah-classic",
      "other",
    ]);
  });

  it("sorts equal priority by catalogRank ascending and id localeCompare", () => {
    const later = car({ id: "b-car", en: "Match B", zh: "匹配乙", cat: "rare", catalogRank: 5 });
    const earlier = car({ id: "z-car", en: "Match Z", zh: "匹配丙", cat: "rare", catalogRank: 2 });
    const tiedB = car({ id: "a-car", en: "Match A", zh: "匹配甲", cat: "rare", catalogRank: 5 });
    expect(searchVehicles([later, earlier, tiedB], "match").map((v) => v.id)).toEqual(["z-car", "a-car", "b-car"]);
  });

  it("sorts by catalogRank and id when the query is empty", () => {
    expect(searchVehicles([rareOnly, limitedCar, baseCar], "").map((v) => v.id)).toEqual([
      "limited-car",
      "base-car",
      "rare-only",
    ]);
  });
});

describe("filterCatalog", () => {
  const alpha = car({
    id: "alpha",
    en: "Alpha Racer",
    zh: "阿尔法赛车",
    cat: "rare",
    types: ["跑车"],
    catalogRank: 3,
  });
  const beta = car({
    id: "beta",
    en: "Beta Car",
    zh: "贝塔车",
    cat: "limited",
    types: ["超跑"],
    catalogRank: 1,
  });
  const all = [alpha, beta, baseCar];

  it("applies type and search filters", () => {
    expect(filterCatalog(all, "超跑", "").map((v) => v.id)).toEqual(["beta", "base-car"]);
    expect(filterCatalog(all, "all", "alpha").map((v) => v.id)).toEqual(["alpha"]);
    expect(filterCatalog(all, "跑车", "beta")).toEqual([]);
    expect(filterCatalog(all, "all", "car").map((v) => v.id)).toEqual(["base-car", "beta"]);
  });
});

describe("groupVariants", () => {
  const base = car({
    id: "model-x",
    en: "Model X",
    zh: "模型 X",
    cat: "street",
    types: ["跑车"],
    catalogRank: 20,
  });
  const variantOne = car({
    id: "model-x-one",
    en: "Model X One",
    zh: "模型 X 一号",
    cat: "rare",
    base: "Model X",
    types: ["跑车"],
    catalogRank: 15,
  });
  const variantTwo = car({
    id: "model-x-two",
    en: "Model X Two",
    zh: "模型 X 二号",
    cat: "limited",
    base: "Model X",
    types: ["跑车"],
    catalogRank: 16,
  });
  const otherBase = car({
    id: "model-y",
    en: "Model Y",
    zh: "模型 Y",
    cat: "street",
    types: ["超跑"],
    catalogRank: 30,
  });
  const otherVariant = car({
    id: "model-y-one",
    en: "Model Y One",
    zh: "模型 Y 一号",
    cat: "rare",
    base: "Model Y",
    types: ["超跑"],
    catalogRank: 25,
  });
  const allVehicles = [base, variantOne, variantTwo, otherBase, otherVariant];

  it("groups variants under their base when the base is in the list", () => {
    const result = groupVariants([base, variantOne, variantTwo], allVehicles, "");
    expect(result.rows.map((v) => v.id)).toEqual(["model-x"]);
    expect(result.families.get("model-x")?.map((v) => v.id)).toEqual(["model-x-one", "model-x-two"]);
  });

  it("shows a single matching edition directly when searching and its base is not matched", () => {
    const result = groupVariants([variantOne], allVehicles, "one");
    expect(result.rows.map((v) => v.id)).toEqual(["model-x-one"]);
    expect(result.families.has("model-x")).toBe(false);
  });

  it("keeps the base row and family when multiple variants match without the base", () => {
    const result = groupVariants([variantOne, variantTwo], allVehicles, "model x");
    expect(result.rows.map((v) => v.id)).toEqual(["model-x"]);
    expect(result.families.get("model-x")?.map((v) => v.id)).toEqual(["model-x-one", "model-x-two"]);
  });

  it("keeps base and variants when the base itself is matched during search", () => {
    const result = groupVariants([base, variantOne], allVehicles, "model x");
    expect(result.rows.map((v) => v.id)).toEqual(["model-x"]);
    expect(result.families.get("model-x")?.map((v) => v.id)).toEqual(["model-x-one"]);
  });

  it("preserves family encounter order and drops empty families", () => {
    const result = groupVariants([otherVariant, variantOne, otherBase, base], allVehicles, "");
    expect(result.rows.map((v) => v.id)).toEqual(["model-y", "model-x"]);
    expect(result.families.get("model-y")?.map((v) => v.id)).toEqual(["model-y-one"]);
    expect(result.families.get("model-x")?.map((v) => v.id)).toEqual(["model-x-one"]);

    const loneBase = groupVariants([base], allVehicles, "");
    expect(loneBase.rows.map((v) => v.id)).toEqual(["model-x"]);
    expect(loneBase.families.has("model-x")).toBe(false);
  });

  it("resolves base model names ignoring case and punctuation", () => {
    const punctuated = car({
      id: "punctuated-variant",
      en: "Punctuated Variant",
      zh: "标点特别版",
      cat: "rare",
      base: "'95 Model X!",
      types: ["跑车"],
      catalogRank: 40,
    });
    const oldBase = car({
      id: "old-model-x",
      en: "95 Model X",
      zh: "95 模型 X",
      cat: "street",
      types: ["跑车"],
      catalogRank: 41,
    });
    const result = groupVariants([punctuated], [oldBase, punctuated], "");
    expect(result.rows.map((v) => v.id)).toEqual(["old-model-x"]);
    expect(result.families.get("old-model-x")?.map((v) => v.id)).toEqual(["punctuated-variant"]);
  });

  it("treats a variant whose base is absent as its own row", () => {
    const orphan = car({
      id: "orphan",
      en: "Orphan",
      zh: "孤儿车",
      cat: "rare",
      base: "Missing Base",
      types: ["跑车"],
    });
    const result = groupVariants([orphan], [orphan], "");
    expect(result.rows.map((v) => v.id)).toEqual(["orphan"]);
    expect(result.families.has("orphan")).toBe(false);
  });
});
