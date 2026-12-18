import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildViceAtlasVehicles,
  parseViceAtlasCarsScript,
  parseViceAtlasPhotoPack,
} from "./viceAtlas.ts";
import type { ViceAtlasSnapshot } from "./viceAtlas.ts";

const root = join(import.meta.dirname, "../..");
const snapshot = JSON.parse(
  readFileSync(join(root, "scripts/spec/vice-atlas-cars.json"), "utf8"),
) as ViceAtlasSnapshot;

describe("vice atlas source", () => {
  it("parses the source cars script", () => {
    const script = 'const cars = [{"id":"a","en":"A","cat":"street"}]; window.garageImageGroups={};';
    expect(parseViceAtlasCarsScript(script)).toEqual([{ id: "a", en: "A", cat: "street" }]);
  });

  it("parses photo packs into filename data URLs", () => {
    const script = 'Object.assign(vehiclePhotoURLs,{"car.webp":"data:image/webp;base64,AAAA"});';
    expect(parseViceAtlasPhotoPack(script)).toEqual({ "car.webp": "data:image/webp;base64,AAAA" });
  });

  it("builds the exact 594-vehicle taxonomy and counts", () => {
    const data = buildViceAtlasVehicles(snapshot);
    expect(data.vehicles).toHaveLength(594);
    expect(data.collectionTypes.map((c) => c.id)).toEqual([
      "all", "rare", "limited", "easter_egg", "gang", "street",
    ]);
    expect(data.collectionTypes.map((c) => c.label)).toEqual([
      "全部", "稀有", "限定", "彩蛋", "帮派据点", "普通车",
    ]);
    expect(data.types).toEqual([
      "超跑", "跑车", "轿跑", "肌肉车", "轿车", "SUV", "越野",
      "皮卡", "厢式车", "房车", "卡车", "运输车", "作业车", "应急车", "军用",
      "摩托", "自行车", "水上", "飞行",
    ]);
    expect(data.typeGroups.map((g) => g.label)).toEqual([
      "乘用与越野", "多用途与特种", "两轮、水上与飞行",
    ]);
    const counts = {
      all: data.vehicles.length,
      rare: data.vehicles.filter((v) => v.cat === "rare").length,
      limited: data.vehicles.filter((v) => v.cat === "limited").length,
      easter_egg: data.vehicles.filter((v) => v.cat === "easter_egg").length,
      gang: data.vehicles.filter((v) => v.cat === "gang").length,
      street: data.vehicles.filter((v) => v.cat === "street" || v.alsoBase === true).length,
    };
    expect(counts).toEqual({ all: 594, rare: 212, limited: 41, easter_egg: 44, gang: 21, street: 279 });
    expect(data.vehicles.filter((v) => v.alsoBase).map((v) => v.id).sort()).toEqual([
      "mercanblast", "rumpo", "swampblaster",
    ]);
    expect(data.vehicles.filter((v) => v.pic).length).toBe(593);
    expect(data.vehicles.find((v) => v.id === "street-surfer")?.pic).toBeUndefined();
  });

  it("preserves source-shaped realModel metadata with string sources", () => {
    const data = buildViceAtlasVehicles(snapshot);
    const volatus = data.vehicles.find((v) => v.id === "atlantic-volatus");
    expect(volatus?.realModel?.name).toBe("Airbus Helicopters H160");
    expect(volatus?.realModel?.sources).toBe("a");
    const allSources = data.vehicles.flatMap((v) =>
      v.realModel?.sources === undefined ? [] : [v.realModel.sources],
    );
    expect(allSources).toHaveLength(275);
    expect(allSources.every((s) => typeof s === "string" || Array.isArray(s))).toBe(true);
  });
});
