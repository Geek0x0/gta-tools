import { describe, expect, it } from "vitest";
import { pruneUnknown, summarizeProgress, validProgressSets } from "./progress";
import type { ProgressIndexData } from "../data/types";

const index: ProgressIndexData = {
  snapshot: "2026-12-16",
  trackable: { a: ["k1", "k2"], b: ["k3"] },
  ownable: ["o1", "o2"],
};

describe("progress index helpers", () => {
  it("summarizes unique valid and unknown progress", () => {
    expect(summarizeProgress(["k1", "k1", "bad"], ["o2", "o2", "bad"], index)).toEqual({
      found: 1,
      foundTotal: 3,
      owned: 1,
      ownedTotal: 2,
      unknownFound: 1,
      unknownOwned: 1,
    });
  });

  it("prunes unknown and duplicate ids preserving first-seen order", () => {
    expect(pruneUnknown(["k1", "bad", "k1"], ["o2", "bad"], index)).toEqual({ found: ["k1"], owned: ["o2"] });
  });

  it("derives valid found and owned sets from the index", () => {
    expect([...validProgressSets(index).found]).toEqual(["k1", "k2", "k3"]);
    expect([...validProgressSets(index).owned]).toEqual(["o1", "o2"]);
  });
});
