// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TreasureProgress } from "./TreasureProgress";

it("shows treasure count", () => {
  render(<TreasureProgress done={3} total={996} />);
  expect(screen.getByText("寻宝")).toBeTruthy();
  expect(screen.getByText("3/996")).toBeTruthy();
});
