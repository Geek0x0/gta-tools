import { describe, expect, it } from "vitest";
import { buildCheats } from "./cheats.ts";
import { buildTextDict, joaat } from "./text.ts";

const dict = buildTextDict([], [
  [joaat("C1_NAME"), "无敌"],
  [joaat("C1_DESC"), "玩家不会受伤。如需激活，请输入作弊码。"],
  [joaat("C2_DESC"), "如需激活，请输入作弊码。"],
]);

describe("buildCheats", () => {
  it("cuts the effect at the activation hint and falls back to English", () => {
    const out = buildCheats(
      [
        {
          id: "c1",
          name: "Invincibility",
          category: "Player",
          effect: "Invincible",
          unlock_condition: "Story",
          activation: { dpad: ["Up", "Down"] },
          labels: { name: "C1_NAME", description: "C1_DESC" },
        },
        {
          id: "c2",
          name: "Other",
          category: "Combat",
          effect: "English effect",
          unlock_condition: "Always",
          activation: { dpad: ["Left"] },
          labels: { description: "C2_DESC" },
        },
      ],
      dict,
    );
    expect(out.cheats[0]).toEqual({
      id: "c1",
      cat: "Player",
      en: "Invincibility",
      zh: "无敌",
      effect: "玩家不会受伤。",
      dpad: ["Up", "Down"],
      unlock: "Story",
    });
    expect(out.cheats[1]).toMatchObject({ zh: "Other", effect: "English effect" });
  });
});
