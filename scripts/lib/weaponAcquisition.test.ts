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

it("uses store and canonical district names in every buy location", () => {
  const overlay = parseWeaponAcquisition(JSON.parse(readFileSync(new URL("../spec/weapons-acquisition.json", import.meta.url), "utf8")));
  const places = JSON.parse(readFileSync(new URL("../../public/data/places.json", import.meta.url), "utf8")) as {
    points: { a?: string }[];
  };
  const areas = new Set(
    places.points.flatMap((point) => (point.a || "").split(" · ").map((part) => part.trim())).filter(Boolean),
  );
  const buys = Object.entries(overlay.weapons).filter(([, entry]) => entry.kind === "buy");
  expect(buys).toHaveLength(88);
  for (const [id, entry] of buys) {
    expect(entry.whereZh, id).toContain("有售");
    expect(entry.whereZh, id).not.toContain("Variants");
    if (entry.whereZh.includes("Ammu-Nation")) continue;
    expect([...areas].some((area) => entry.whereZh.includes(area)), id).toBe(true);
    expect(entry.whereZh, id).toMatch(/（[^）]+）有售。$/);
  }
  const featured = buys.filter(([id]) => id.endsWith("_shop_featured_01"));
  expect(featured).toHaveLength(28);
  expect(featured.every(([, entry]) => entry.whereZh !== "Variants 货架有售。")).toBe(true);
  for (const [, entry] of Object.entries(overlay.weapons)) {
    expect(entry.whereZh).not.toContain("仓库区");
  }
});

it("states both the keypad door code and the safe code for the Balsero reward", () => {
  const overlay = parseWeaponAcquisition(JSON.parse(readFileSync(new URL("../spec/weapons-acquisition.json", import.meta.url), "utf8")));
  const whereZh = overlay.weapons.weaponkit_pistol_fiftycal_reward_puzzbew_01.whereZh;
  expect(whereZh).toContain("789987");
  expect(whereZh).toContain("031462");
});
