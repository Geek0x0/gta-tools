// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { PlaceCategory, PlacePoint, PlacesData } from "../data/types";

const mocks = vi.hoisted(() => {
  const treasure: [string, number][] = [
    ["keypad_doors", 11],
    ["native_cards_jack_of_hearts", 482],
    ["native_keypad_safes", 373],
    ["native_stunt_jumps", 130],
  ];
  const other: [string, number][] = [["native_book_swaps", 1894]];
  const categories: PlaceCategory[] = [...treasure, ...other].map(([id, count]) => ({
    id,
    en: id,
    zh: id,
    count,
    track: true,
  }));
  const points: PlacePoint[] = categories.flatMap((category) =>
    Array.from({ length: category.count }, (_, i) => ({
      k: `${category.id}-${i}`,
      c: category.id,
      n: `${category.id} ${i}`,
      x: 0,
      y: 0,
      s: "gtavimap" as const,
    })),
  );
  const places: PlacesData = {
    snapshot: "2026-12-16",
    groups: [
      {
        id: "treasure",
        en: "Treasure",
        zh: "寻宝类别",
        color: "#111111",
        defaultOn: false,
        categories,
      },
    ],
    points,
    treasureCategories: treasure.map(([id]) => id),
  };
  return {
    places,
    found: ["keypad_doors-0", "native_keypad_safes-0", "native_stunt_jumps-0"],
  };
});

vi.mock("../lib/data", () => ({
  loadPlaces: vi.fn(),
  useAsync: () => ({ data: mocks.places, error: false, loading: false, retry: () => {} }),
}));

vi.mock("../lib/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/store")>();
  return { ...actual, useProgress: () => ({ found: mocks.found }) };
});

import { CollectPage } from "./CollectPage";

describe("CollectPage", () => {
  it("shows treasure progress and the total trackable count", () => {
    render(
      <MemoryRouter>
        <CollectPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("寻宝进度")).toBeTruthy();
    expect(screen.getByText("寻宝")).toBeTruthy();
    expect(screen.getByText("3/996")).toBeTruthy();
    expect(document.querySelector(".hub-hero-value")?.textContent).toBe("3/2890");
    expect(document.querySelector(".hero-total")?.textContent).toBe("/2890");
  });
});
