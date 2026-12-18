import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Vehicle } from "../data/types.ts";
import {
  VEHICLE_GUIDE_GROUPS,
  filterGuideVehicles,
  groupVehicles,
  guideGroupId,
  matchesVehicleQuery,
  vehicleGuideGroup,
  vehicleGuideText,
} from "./vehiclesGuide.ts";

const base = { id: "v", en: "Comet", zh: "彗星", cat: "street", types: [] } as Vehicle;

describe("groupVehicles", () => {
  it("groups in fixed order and puts unknown cat in other", () => {
    const vehicles: Vehicle[] = [
      { ...base, id: "a", cat: "street" },
      { ...base, id: "b", cat: "rare" },
      { ...base, id: "c", cat: "bogus" as unknown as Vehicle["cat"] },
    ];
    expect(groupVehicles(vehicles).map((g) => [g.id, g.vehicles.length])).toEqual([
      ["street", 1],
      ["rare", 1],
      ["other", 1],
    ]);
  });

  it("omits empty groups, including other", () => {
    const vehicles: Vehicle[] = [{ ...base, id: "a", cat: "gang" }];
    expect(groupVehicles(vehicles).map((g) => g.id)).toEqual(["gang"]);
    expect(groupVehicles([])).toEqual([]);
  });

  it("keeps every input vehicle exactly once and preserves input order", () => {
    const vehicles: Vehicle[] = [
      { ...base, id: "a", cat: "limited" },
      { ...base, id: "b", cat: "easter_egg" },
      { ...base, id: "c", cat: "limited" },
      { ...base, id: "d", cat: "" as unknown as Vehicle["cat"] },
    ];
    const grouped = groupVehicles(vehicles);
    expect(grouped.flatMap((g) => g.vehicles.map((v) => v.id))).toEqual(["a", "c", "b", "d"]);
    expect(grouped.map((g) => g.id)).toEqual(["limited", "easter_egg", "other"]);
  });

  it("uses the fixed labels", () => {
    expect(VEHICLE_GUIDE_GROUPS).toEqual([
      { id: "street", label: "街头" },
      { id: "rare", label: "稀有" },
      { id: "limited", label: "限定" },
      { id: "gang", label: "帮派" },
      { id: "easter_egg", label: "彩蛋" },
      { id: "other", label: "其他" },
    ]);
  });
});

describe("vehicleGuideGroup", () => {
  it("returns known cats and falls back to other", () => {
    expect(vehicleGuideGroup(base)).toBe("street");
    expect(vehicleGuideGroup({ ...base, cat: "easter_egg" })).toBe("easter_egg");
    expect(vehicleGuideGroup({ ...base, cat: "bogus" as unknown as Vehicle["cat"] })).toBe("other");
    expect(vehicleGuideGroup({ ...base, cat: undefined as unknown as Vehicle["cat"] })).toBe("other");
  });

  it("exposes guideGroupId as the same helper", () => {
    expect(guideGroupId(base)).toBe(vehicleGuideGroup(base));
    expect(guideGroupId({ ...base, cat: "bogus" as unknown as Vehicle["cat"] })).toBe("other");
  });
});

describe("vehicleGuideText", () => {
  it("uses rec then egg then unlock then loc then findTip then fallback", () => {
    expect(vehicleGuideText({ ...base, rec: "任务奖励", loc_zh: "好麦坞" })).toEqual({
      primary: "任务奖励",
      secondary: "好麦坞",
    });
    expect(vehicleGuideText({ ...base, loc_zh: "好麦坞" })).toEqual({
      primary: "好麦坞",
      secondary: null,
    });
    expect(
      vehicleGuideText({ ...base, findTip: { title: "屋顶", steps: ["跳上箱子", "翻进通风口"] } }),
    ).toEqual({
      primary: "屋顶；跳上箱子；翻进通风口",
      secondary: null,
    });
    expect(vehicleGuideText(base)).toEqual({ primary: "暂无获取说明", secondary: null });
  });

  it("prefers egg over unlock and skips blank fields", () => {
    expect(vehicleGuideText({ ...base, rec: "  ", egg: "彩蛋奖励", unlock: "解锁条件" })).toEqual({
      primary: "彩蛋奖励",
      secondary: null,
    });
    expect(vehicleGuideText({ ...base, unlock: "解锁条件", egg: "" })).toEqual({
      primary: "解锁条件",
      secondary: null,
    });
  });

  it("trims text and does not duplicate loc_zh as secondary", () => {
    expect(vehicleGuideText({ ...base, rec: " 任务奖励 ", loc_zh: " 任务奖励 " })).toEqual({
      primary: "任务奖励",
      secondary: null,
    });
    expect(vehicleGuideText({ ...base, rec: "任务奖励", loc_zh: "   " })).toEqual({
      primary: "任务奖励",
      secondary: null,
    });
  });

  it("falls back to findTip text when it is the only acquisition text", () => {
    expect(vehicleGuideText({ ...base, findTip: { steps: [" ", "跳上箱子"] } })).toEqual({
      primary: "跳上箱子",
      secondary: null,
    });
  });
});

describe("matchesVehicleQuery", () => {
  it("searches names, aliases, and findTip text", () => {
    const v = { ...base, aliases: ["S2"], findTip: { title: "通风口" } };
    expect(matchesVehicleQuery(v, "comet")).toBe(true);
    expect(matchesVehicleQuery(v, "s2")).toBe(true);
    expect(matchesVehicleQuery(v, "通风口")).toBe(true);
    expect(matchesVehicleQuery(v, "a+b")).toBe(false);
    expect(matchesVehicleQuery(v, "")).toBe(true);
    expect(matchesVehicleQuery(v, "   ")).toBe(true);
  });

  it("searches acquisition fields and realModel aliases", () => {
    const v = {
      ...base,
      modelZh: "陆上彗星",
      base: "Comet Base",
      realModel: { name: "Comet", aliases: ["保时捷 911"] },
      rec: "任务奖励",
      egg: "彩蛋奖励",
      unlock: "解锁条件",
      loc_zh: "好麦坞",
    };
    for (const query of ["陆上彗星", "comet base", "保时捷", "任务奖励", "彩蛋奖励", "解锁条件", "好麦坞"]) {
      expect(matchesVehicleQuery(v, query)).toBe(true);
    }
    expect(matchesVehicleQuery(v, "不存在")).toBe(false);
  });

  it("is case-insensitive and safe on undefined fields", () => {
    expect(matchesVehicleQuery({ ...base, en: "Comet S2" }, "COMET")).toBe(true);
    expect(matchesVehicleQuery({ ...base, aliases: undefined, findTip: undefined }, "comet")).toBe(true);
    expect(matchesVehicleQuery({} as Vehicle, "")).toBe(true);
    expect(matchesVehicleQuery({} as Vehicle, "x")).toBe(false);
  });
});

describe("filterGuideVehicles", () => {
  it("combines group and query filters", () => {
    const vehicles: Vehicle[] = [
      { ...base, id: "a", en: "Comet", cat: "street" },
      { ...base, id: "b", en: "Comet", cat: "rare" },
      { ...base, id: "c", en: "Cheetah", cat: "rare" },
      { ...base, id: "d", en: "Comet", cat: "bogus" as unknown as Vehicle["cat"] },
    ];
    expect(filterGuideVehicles(vehicles, "all", "").map((v) => v.id)).toEqual(["a", "b", "c", "d"]);
    expect(filterGuideVehicles(vehicles, "rare", "").map((v) => v.id)).toEqual(["b", "c"]);
    expect(filterGuideVehicles(vehicles, "rare", "comet").map((v) => v.id)).toEqual(["b"]);
    expect(filterGuideVehicles(vehicles, "other", "comet").map((v) => v.id)).toEqual(["d"]);
    expect(filterGuideVehicles(vehicles, "all", "cheetah").map((v) => v.id)).toEqual(["c"]);
  });
});

describe("committed vehicle data", () => {
  const vehicles = (
    JSON.parse(
      readFileSync(new URL("../../public/data/vehicles.json", import.meta.url), "utf8"),
    ) as { vehicles: Vehicle[] }
  ).vehicles;

  it("maps every committed category to a known group", () => {
    const known = new Set(VEHICLE_GUIDE_GROUPS.map((g) => g.id));
    for (const vehicle of vehicles) {
      expect(known.has(vehicleGuideGroup(vehicle))).toBe(true);
    }
  });

  it("keeps the committed counts", () => {
    expect(vehicles).toHaveLength(594);
    const counts = Object.fromEntries(
      groupVehicles(vehicles).map((g) => [g.id, g.vehicles.length]),
    );
    expect(counts).toEqual({ street: 276, rare: 212, limited: 41, gang: 21, easter_egg: 44 });
  });
});
