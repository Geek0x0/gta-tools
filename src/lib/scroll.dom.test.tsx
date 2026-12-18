// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { createElement, createRef } from "react";
import { MemoryRouter, useNavigate } from "react-router";
import { describe, expect, it } from "vitest";
import { useScrollRestore } from "./scroll";

function Harness() {
  const ref = createRef<HTMLElement>();
  const navigate = useNavigate();
  useScrollRestore(ref);
  return createElement("main", { ref, "data-testid": "main" },
    createElement("button", { onClick: () => navigate("/a?x=1") }, "same"),
    createElement("button", { onClick: () => navigate("/b") }, "other"),
  );
}

describe("useScrollRestore", () => {
  it("keeps scroll for a search-only change and resets on a path change", () => {
    render(createElement(MemoryRouter, { initialEntries: ["/a"] }, createElement(Harness)));
    const main = screen.getByTestId("main");
    main.scrollTop = 240;
    fireEvent.click(screen.getByText("same"));
    expect(main.scrollTop).toBe(240);
    fireEvent.click(screen.getByText("other"));
    expect(main.scrollTop).toBe(0);
  });
});
