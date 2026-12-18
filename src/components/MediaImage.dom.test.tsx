// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MediaImage } from "./MediaImage";

describe("MediaImage DOM", () => {
  it("renders the primary image and falls back to the placeholder on error", () => {
    const { container } = render(<MediaImage src="/img/primary.webp" alt="车辆" />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("/img/primary.webp");
    expect(img?.getAttribute("alt")).toBe("车辆");

    fireEvent.error(img!);

    expect(container.querySelector("img")).toBeNull();
    const placeholder = screen.getByRole("img", { name: "车辆" });
    expect(placeholder.className).toBe("media-fallback");
    expect(placeholder.textContent).toBe("暂无图片");
  });

  it("uses the default placeholder label when alt is empty", () => {
    const { container } = render(<MediaImage src="/img/primary.webp" />);
    fireEvent.error(container.querySelector("img")!);

    const placeholder = screen.getByRole("img", { name: "图片不可用" });
    expect(placeholder.textContent).toBe("暂无图片");
  });

  it("renders the placeholder for an empty src without waiting for an error", () => {
    const { container } = render(<MediaImage src="" alt="载具" />);

    expect(container.querySelector("img")).toBeNull();
    const placeholder = screen.getByRole("img", { name: "载具" });
    expect(placeholder.className).toBe("media-fallback");
    expect(placeholder.textContent).toBe("暂无图片");
  });

  it("renders a custom fallback node when provided", () => {
    const { container } = render(
      <MediaImage src="/img/primary.webp" fallback={<span className="custom-fallback">本地备用</span>} />,
    );
    fireEvent.error(container.querySelector("img")!);

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("本地备用")).toBeTruthy();
  });

  it("renders a custom fallback node for an empty src without waiting for an error", () => {
    const { container } = render(
      <MediaImage src="" fallback={<span className="custom-fallback">本地备用</span>} />,
    );

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("本地备用")).toBeTruthy();
  });

  it("switches to fallbackSrc on primary error and shows the placeholder if it also fails", () => {
    const { container } = render(<MediaImage src="/img/primary.webp" fallbackSrc="/img/local.webp" />);
    fireEvent.error(container.querySelector("img")!);

    const fallbackImg = container.querySelector("img");
    expect(fallbackImg?.getAttribute("src")).toBe("/img/local.webp");

    fireEvent.error(fallbackImg!);

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("暂无图片")).toBeTruthy();
  });

  it("resets the failure state when src changes", () => {
    const { container, rerender } = render(<MediaImage src="/img/old.webp" />);
    fireEvent.error(container.querySelector("img")!);
    expect(screen.getByText("暂无图片")).toBeTruthy();

    rerender(<MediaImage src="/img/new.webp" />);

    const next = container.querySelector("img");
    expect(next?.getAttribute("src")).toBe("/img/new.webp");
    expect(screen.queryByText("暂无图片")).toBeNull();
  });
});
