// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PlacePoint, PlacesData } from "../data/types";
import { usePlaceIndex } from "../lib/places";
import { reset, toggleFound } from "../lib/store";
import { FilterPanel } from "./MapPage";

function point(k: string, c: string): PlacePoint {
  return { k, c, n: k, x: 0, y: 0, s: "gtavimap" };
}

const places: PlacesData = {
  snapshot: "2026-12-16",
  groups: [
    {
      id: "robberies",
      en: "Robberies",
      zh: "抢劫",
      color: "#111111",
      defaultOn: false,
      categories: [
        { id: "native_keypad_safes", en: "Safes", zh: "保险箱", count: 2, track: true },
        { id: "keypad_doors", en: "Doors", zh: "密码门", count: 1, track: true },
      ],
    },
  ],
  points: [
    point("safe-1", "native_keypad_safes"),
    point("safe-2", "native_keypad_safes"),
    point("door-1", "keypad_doors"),
  ],
  treasureCategories: ["keypad_doors", "native_keypad_safes"],
};

function Panel() {
  const index = usePlaceIndex(places);
  return (
    <FilterPanel
      places={places}
      index={index}
      enabled={new Set()}
      enabledList={[]}
      hideFound={false}
      onHideFound={() => {}}
      labels={false}
      onPick={() => {}}
      candidates={[]}
    />
  );
}

beforeEach(() => {
  reset();
});

afterEach(() => {
  reset();
});

describe("FilterPanel", () => {
  it("shows treasure progress and updates it after a point is found", () => {
    render(<Panel />);

    const treasureCount = () => screen.getByText("寻宝").parentElement?.textContent;

    expect(treasureCount()).toBe("寻宝0/3");

    act(() => {
      toggleFound("safe-1");
    });

    expect(treasureCount()).toBe("寻宝1/3");
  });
});
