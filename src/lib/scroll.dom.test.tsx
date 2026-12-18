// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement, createRef } from "react";
import { MemoryRouter, useNavigate } from "react-router";
import { describe, expect, it } from "vitest";
import { scrollIntent, useScrollRestore } from "./scroll";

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

  it("keeps scroll for query-only navigation", () => {
    expect(scrollIntent("/a", "/a", "PUSH")).toBe("keep");
  });

  it("restores on POP and resets on PUSH", () => {
    expect(scrollIntent("/a", "/b", "POP")).toBe("restore");
    expect(scrollIntent("/a", "/b", "PUSH")).toBe("reset");
  });

  it("restores the saved offset after a POP navigation", async () => {
    sessionStorage.setItem("scroll:default:/a", "180");
    function BackHarness() {
      const navigate = useNavigate();
      const ref = createRef<HTMLElement>();
      useScrollRestore(ref);
      return createElement("main", { ref, "data-testid": "restoring" },
        createElement("button", { onClick: () => navigate(-1) }, "back"));
    }
    render(createElement(MemoryRouter, { initialEntries: ["/a", "/b"], initialIndex: 1 },
      createElement(BackHarness)));
    const main = screen.getByTestId("restoring");
    fireEvent.click(screen.getByText("back"));
    await waitFor(() => expect(main.scrollTop).toBe(180));
    sessionStorage.clear();
  });
});
