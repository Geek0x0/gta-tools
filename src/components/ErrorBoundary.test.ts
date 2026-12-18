import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary";

describe("ErrorBoundary", () => {
  it("derives hasError state from an error", () => {
    expect(ErrorBoundary.getDerivedStateFromError()).toEqual({ hasError: true });
  });

  it("renders children when there is no error", () => {
    const html = renderToStaticMarkup(
      createElement(ErrorBoundary, null, createElement("div", null, "ok")),
    );
    expect(html).toContain("ok");
  });
});
