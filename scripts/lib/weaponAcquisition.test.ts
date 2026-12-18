import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseWeaponAcquisition, readWeaponAcquisition, validateWeaponAcquisitionCoverage } from "./weaponAcquisition.ts";

const valid = {
  kind: "buy", price: 550, priceNote: null, unlock: "无",
  whereZh: "各 Ammu-Nation 均有售。",
  sources: ["https://example.com/weapons"], confidence: "verified",
};

it("accepts a valid overlay", () => {
  const o = parseWeaponAcquisition({ snapshot: "2026-12-18", weapons: { w1: valid } });
  expect(o.weapons.w1.price).toBe(550);
  const game = parseWeaponAcquisition({
    snapshot: "s",
    weapons: { w1: { ...valid, sources: ["game:shop_items"], confidence: "game", missable: true } },
  });
  expect(game.weapons.w1).toMatchObject({ confidence: "game", missable: true });
});

it.each([
  ["missing id", {}, ["w1"]],
  ["extra id", { w1: valid, w2: valid }, ["w1"]],
])("coverage rejects %s", (_name, weapons, ids) => {
  expect(() => validateWeaponAcquisitionCoverage(parseWeaponAcquisition({ snapshot: "s", weapons }), ids)).toThrow();
});

it.each([
  [{ ...valid, kind: "unknown" }, /kind/],
  [{ ...valid, price: -1 }, /price/],
  [{ ...valid, price: 1.5 }, /price/],
  [{ ...valid, price: "550" }, /price/],
  [{ ...valid, kind: "buy", price: null, priceNote: null }, /priceNote/],
  [{ ...valid, unlock: " " }, /unlock/],
  [{ ...valid, whereZh: "" }, /whereZh/],
  [{ ...valid, sources: [] }, /sources/],
  [{ ...valid, sources: ["http://example.com"] }, /https/],
  [{ ...valid, sources: ["game:unknown"] }, /source/],
  [{ ...valid, confidence: "maybe" }, /confidence/],
  [{ ...valid, missable: "yes" }, /missable/],
])("rejects invalid entry %o", (entry, pattern) => {
  expect(() => parseWeaponAcquisition({ snapshot: "s", weapons: { w1: entry } })).toThrow(pattern);
});

it("accepts non-buy null price without note", () => {
  const o = parseWeaponAcquisition({ snapshot: "s", weapons: { w1: { ...valid, kind: "base", price: null, priceNote: null } } });
  expect(o.weapons.w1.price).toBeNull();
});

it("omits priceNote when null and rejects blank priceNote", () => {
  const o = parseWeaponAcquisition({ snapshot: "s", weapons: { w1: valid } });
  expect("priceNote" in o.weapons.w1).toBe(false);
  expect(() =>
    parseWeaponAcquisition({ snapshot: "s", weapons: { w1: { ...valid, priceNote: " " } } }),
  ).toThrow(/priceNote/);
});

it("enforces game confidence and game:shop_items pairing", () => {
  expect(() =>
    parseWeaponAcquisition({ snapshot: "s", weapons: { w1: { ...valid, sources: ["game:shop_items"] } } }),
  ).toThrow(/confidence/);
  expect(() =>
    parseWeaponAcquisition({ snapshot: "s", weapons: { w1: { ...valid, confidence: "game" } } }),
  ).toThrow(/source/);
});

it("treats __proto__ weapon id as an own key during coverage", () => {
  const raw = JSON.parse(
    `{"snapshot":"s","weapons":{"w1":${JSON.stringify(valid)},"__proto__":${JSON.stringify(valid)}}}`,
  );
  const o = parseWeaponAcquisition(raw);
  expect(Object.keys(o.weapons)).toContain("__proto__");
  expect(() => validateWeaponAcquisitionCoverage(o, ["w1"])).toThrow(/extra: __proto__/);
});

it("wraps read errors with the file path", async () => {
  await expect(readWeaponAcquisition("/nonexistent-root")).rejects.toThrow(/scripts\/spec\/weapons-acquisition\.json/);
});

it("covers exactly the 192 committed weapons with valid entries", () => {
  const overlay = parseWeaponAcquisition(JSON.parse(readFileSync(new URL("../spec/weapons-acquisition.json", import.meta.url), "utf8")));
  const data = JSON.parse(readFileSync(new URL("../../public/data/weapons.json", import.meta.url), "utf8")) as { weapons: { id: string }[] };
  expect(data.weapons).toHaveLength(192);
  validateWeaponAcquisitionCoverage(overlay, data.weapons.map((w) => w.id));
});

it("cites a public guide alongside every game-backed unlock claim", () => {
  const overlay = parseWeaponAcquisition(JSON.parse(readFileSync(new URL("../spec/weapons-acquisition.json", import.meta.url), "utf8")));
  for (const entry of Object.values(overlay.weapons)) {
    if (entry.confidence === "game") {
      expect(entry.sources.some((source) => source.startsWith("https://"))).toBe(true);
    }
  }
});

it("keeps catalog-only, world-pickup, and mislocated rows out of game shop buys", () => {
  const overlay = parseWeaponAcquisition(JSON.parse(readFileSync(new URL("../spec/weapons-acquisition.json", import.meta.url), "utf8")));
  for (const id of [
    "weaponspec_melee_golfclub_default",
    "weaponspec_melee_machete_default",
    "weaponspec_melee_poolcue_default",
    "weaponkit_sniper_hunter_adv_excon_secresdr3_01",
  ]) {
    expect(overlay.weapons[id]).toMatchObject({ price: null });
    expect(overlay.weapons[id].kind).not.toBe("buy");
    expect(overlay.weapons[id].confidence).not.toBe("game");
  }
  expect(overlay.weapons.weaponkit_pistol_polymer_reward_s4s_01.whereZh).toContain("大围栏");
  expect(overlay.weapons.weaponkit_pistol_polymer_reward_s4s_01.whereZh).not.toContain("仓库区");
  expect(overlay.weapons.weaponkit_pistol_polymer_reward_s4s_01.whereZh).not.toContain("珍珠区");
});

it("uses expected store and canonical district names in every buy location", () => {
  const overlay = parseWeaponAcquisition(JSON.parse(readFileSync(new URL("../spec/weapons-acquisition.json", import.meta.url), "utf8")));
  const places = JSON.parse(readFileSync(new URL("../../public/data/places.json", import.meta.url), "utf8")) as {
    points: { a?: string }[];
  };
  const areas = new Set(
    places.points.flatMap((point) => (point.a || "").split(" · ").map((part) => part.trim())).filter(Boolean),
  );
  const featuredStores: Record<string, { area: string; store: string }> = {
    weaponkit_pistol_civilian_shop_featured_01: { area: "兰托礁岛", store: "Chuck's Tackle & Shot" },
    weaponkit_pistol_military_shop_featured_01: { area: "哈姆雷特", store: "Big Shots" },
    weaponkit_pistol_polymer_shop_featured_01: { area: "巴尔塞罗", store: "Black Eagle" },
    weaponkit_pistol_service_shop_featured_01: { area: "哈姆雷特", store: "Big Shots" },
    weaponkit_pistol_tactical_shop_featured_01: { area: "市中心", store: "Quickscope" },
    weaponkit_revolver_civilian_shop_featured_01: { area: "安柏西亚", store: "Biff's Gun Supply" },
    weaponkit_revolver_compact_shop_featured_01: { area: "大围栏", store: "Iron & Oak" },
    weaponkit_revolver_magnum_shop_featured_01: { area: "南区", store: "Phil's Ammu-Nation" },
    weaponkit_smg_combatpdw_shop_featured_01: { area: "大围栏", store: "Iron & Oak" },
    weaponkit_smg_heavy_shop_featured_01: { area: "巴尔塞罗", store: "Jackson Firearms" },
    weaponkit_smg_machine_shop_featured_01: { area: "萨尔顿", store: "Vice City Firearms" },
    weaponkit_smg_micro_shop_featured_01: { area: "特科斯塔", store: "Tequesta Guns" },
    weaponkit_smg_tactical_shop_featured_01: { area: "伦纳德郡", store: "Griffin Shooting Range" },
    weaponkit_shotgun_double_shop_featured_01: { area: "卡普里", store: "Woodhatch" },
    weaponkit_shotgun_pumpaction_shop_featured_01: { area: "贝尔镇", store: "Tactical Outlet Guns" },
    weaponkit_shotgun_pumpaction_short_shop_featured_01: { area: "盖尔霍恩港", store: "Pawn & Gun" },
    weaponkit_shotgun_combat_shop_featured_01: { area: "岩脊区", store: "Vice City Gun & Pawn" },
    weaponkit_shotgun_sbs_shop_featured_01: { area: "盖尔霍恩港", store: "Gellhorn Outfitters" },
    weaponkit_shotgun_sbs_short_shop_featured_01: { area: "珍珠区", store: "Zenon's Pawn Shop" },
    weaponkit_shotgun_semiauto_shop_featured_01: { area: "巴尔塞罗", store: "Black Eagle" },
    weaponkit_autorifle_assault_shop_featured_01: { area: "盖尔霍恩港", store: "Rodgers Ranch" },
    weaponkit_autorifle_assault_short_shop_featured_01: { area: "小古巴", store: "Martez Empeños" },
    weaponkit_autorifle_bullpup_shop_featured_01: { area: "罪恶海滩", store: "Prestige Firearms" },
    weaponkit_autorifle_carbine_shop_featured_01: { area: "南区", store: "Phil's Ammu-Nation" },
    weaponkit_sniper_country_shop_featured_01: { area: "沃森湾", store: "Guns Aplenty!" },
    weaponkit_sniper_hunter_shop_featured_01: { area: "鲁莫科斯郡", store: "Rusty Willis Jr. Hunting Supplies" },
    weaponkit_tacrifle_carbine_shop_featured_01: { area: "南风", store: "Barrage Gun Supply" },
    weaponkit_tacrifle_hunting_shop_featured_01: { area: "马里亚纳郡", store: "Richardson Hunting" },
  };
  const buys = Object.entries(overlay.weapons).filter(([, entry]) => entry.kind === "buy");
  expect(buys).toHaveLength(88);
  const generic: string[] = [];
  const featured: string[] = [];
  for (const [id, entry] of buys) {
    expect(entry.whereZh, id).toMatch(/有售。$/);
    expect(entry.whereZh, id).not.toMatch(/Variants|各店|所有商店|各大商店|默认商店/);
    if (entry.whereZh.startsWith("Ammu-Nation")) {
      expect(id, id).toMatch(/^weaponspec_/);
      expect(entry.whereZh, id).toMatch(/^Ammu-Nation.*（[^（）]+货架）有售。$/);
      generic.push(id);
      continue;
    }
    const expected = featuredStores[id];
    expect(expected, id).toBeDefined();
    const match = entry.whereZh.match(/^在(.+)（([^（）]+)）有售。$/);
    expect(match, id).not.toBeNull();
    expect(match?.[2], id).toBe(expected.store);
    expect(areas.has(expected.area), expected.area).toBe(true);
    expect(match?.[1], id).toContain(expected.area);
    featured.push(id);
  }
  expect(generic).toHaveLength(60);
  expect(featured).toHaveLength(28);
  expect(featured.sort()).toEqual(Object.keys(featuredStores).sort());
  for (const [, entry] of Object.entries(overlay.weapons)) {
    expect(entry.whereZh).not.toContain("仓库区");
  }
});

it("states the keypad door code before the safe code for the Balsero reward", () => {
  const overlay = parseWeaponAcquisition(JSON.parse(readFileSync(new URL("../spec/weapons-acquisition.json", import.meta.url), "utf8")));
  const whereZh = overlay.weapons.weaponkit_pistol_fiftycal_reward_puzzbew_01.whereZh;
  expect(whereZh).toMatch(/先用密码 789987 打开密码门/);
  expect(whereZh).toMatch(/再输入保险箱密码 031462/);
});
