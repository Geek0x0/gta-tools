// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { useItemParam } from "./deepLink";

function Probe() {
  const { item, setItem, clearItem } = useItemParam();
  const location = useLocation();
  return createElement("div", null,
    createElement("span", { "data-testid": "item" }, item ?? "none"),
    createElement("span", { "data-testid": "search" }, location.search),
    createElement("button", { onClick: () => setItem("b") }, "set"),
    createElement("button", { onClick: clearItem }, "clear"),
  );
}

describe("useItemParam", () => {
  it("reads, writes, and clears the item search param", () => {
    render(createElement(MemoryRouter, { initialEntries: ["/catalog/clothing?item=a"] },
      createElement(Routes, null,
        createElement(Route, { path: "/catalog/clothing", element: createElement(Probe) }),
      ),
    ));
    expect(screen.getByTestId("item").textContent).toBe("a");
    fireEvent.click(screen.getByText("set"));
    expect(screen.getByTestId("search").textContent).toBe("?item=b");
    fireEvent.click(screen.getByText("clear"));
    expect(screen.getByTestId("search").textContent).toBe("");
  });
});
