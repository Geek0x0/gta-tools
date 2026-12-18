/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLATINUM_REQUIREMENTS, PLATINUM_TOTAL, PLATINUM_GROUPS } from "./platinum.ts";

describe("platinum requirements", () => {
  it("has 35 unique rows split 12/20/3", () => {
    expect(PLATINUM_TOTAL).toBe(35);
    expect(PLATINUM_REQUIREMENTS).toHaveLength(35);
    expect(new Set(PLATINUM_REQUIREMENTS.map((r) => r.id)).size).toBe(35);
    const counts = PLATINUM_REQUIREMENTS.reduce<Record<string, number>>((acc, r) => {
      acc[r.group] = (acc[r.group] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ story: 12, exploration: 20, discovery: 3 });
    expect(Object.keys(PLATINUM_GROUPS)).toEqual(["story", "exploration", "discovery"]);
  });

  it("pins the exact targets and units", () => {
    const target = Object.fromEntries(PLATINUM_REQUIREMENTS.map((r) => [r.id, r.target]));
    expect(target).toMatchObject({
      story: 1, "optional-tasks": 100, "gang-ops": 39, "bank-jobs": 22, payday: 7,
      "smash-grabs": 34, "stick-ups": 50, "fence-narcotics": 100000, "fence-jewelry": 100000,
      "fence-marked-bills": 250000, "fence-vehicles": 200000, vaults: 8, kenton: 5,
      "card-sets": 15, waink: 100, underwater: 33, books: 30, meditations: 15,
      flamingos: 100, playlists: 2, styles: 70, races: 30, "race-gold": 10,
      "shooting-gold": 42, videogames: 4, pool: 5, minigolf: 2, basketball: 90,
      drone: 42, stunts: 300, challenges: 70, bret: 15, vehicles: 200, weapons: 50, animals: 100,
    });
    for (const r of PLATINUM_REQUIREMENTS) {
      expect(Number.isInteger(r.target)).toBe(true);
      expect(r.target).toBeGreaterThan(0);
      expect(["count", "money"]).toContain(r.unit);
    }
    expect(PLATINUM_REQUIREMENTS.filter((r) => r.unit === "money").map((r) => r.id)).toEqual([
      "fence-narcotics", "fence-jewelry", "fence-marked-bills", "fence-vehicles",
    ]);
  });

  it("resolves every auto rule against committed places data", () => {
    const places = JSON.parse(
      readFileSync(new URL("../../public/data/places.json", import.meta.url), "utf8"),
    ) as {
      groups: { id: string; categories: { id: string; count: number }[] }[];
    };
    const groupIds = new Set(places.groups.map((g) => g.id));
    const categories = new Map(
      places.groups.flatMap((g) => g.categories.map((c) => [c.id, c] as const)),
    );

    for (const r of PLATINUM_REQUIREMENTS) {
      if (!r.auto) continue;
      if (r.auto.kind === "categories") {
        for (const id of r.auto.ids) {
          expect(categories.has(id), `${r.id}: unknown category ${id}`).toBe(true);
        }
      } else {
        expect(groupIds.has(r.auto.groupId), `${r.id}: unknown group ${r.auto.groupId}`).toBe(true);
      }
    }

    const bankJobs = PLATINUM_REQUIREMENTS.find((r) => r.id === "bank-jobs");
    expect(bankJobs?.auto).toEqual({
      kind: "categories",
      ids: ["native_region_banks", "big_banks"],
    });

    const waink = PLATINUM_REQUIREMENTS.find((r) => r.id === "waink");
    expect(waink?.auto?.kind).toBe("categories");
    if (waink?.auto?.kind === "categories") {
      const total = waink.auto.ids.reduce((sum, id) => sum + categories.get(id)!.count, 0);
      expect(total).toBe(108);
    }
  });
});
