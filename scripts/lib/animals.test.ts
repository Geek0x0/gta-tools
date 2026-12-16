import { describe, expect, it } from "vitest";
import { buildAnimals } from "./animals.ts";
import { buildTextDict } from "./text.ts";

const dict = buildTextDict(
  [
    ["a", "Mammal"],
    ["b", "Swamp"],
    ["c", "Marsh"],
  ],
  [
    ["a", "哺乳动物"],
    ["b", "沼泽"],
  ],
);

describe("buildAnimals", () => {
  it("collects attributes, continuing a label after a zero-width-space label", () => {
    const out = buildAnimals(
      [
        {
          id: "gator",
          name: "Alligator",
          description: "Dangerous.",
          filter: "Hunting",
          counters: [
            { label: "Time Hunted" },
            { label: "Class", content: "Mammal" },
            { label: "Key Habitats", content: "Swamp" },
            { label: "\u200b", content: "Marsh" },
            { label: "Fish Size", content: "Large" },
          ],
        },
      ],
      dict,
    );
    expect(out.animals[0]).toEqual({
      id: "gator",
      en: "Alligator",
      zh: "Alligator",
      desc: "Dangerous.",
      g: "Hunting",
      cls: "哺乳动物",
      hab: ["沼泽", "Marsh"],
      size: "Large",
    });
  });

  it("resets the continuation label after a counter without content", () => {
    const out = buildAnimals(
      [
        {
          id: "x",
          name: "X",
          description: "d",
          filter: "Fishing",
          counters: [{ label: "Class", content: "Mammal" }, { label: "Count" }, { label: "\u200b", content: "Swamp" }],
        },
      ],
      dict,
    );
    expect(out.animals[0].hab).toBeUndefined();
  });
});
