import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PlacePoint } from "../data/types";

const state = vi.hoisted(() => ({ found: [] as string[] }));
vi.mock("../lib/store", async (importOriginal) => ({ ...(await importOriginal<typeof import("../lib/store")>()), useProgress: () => ({ found: state.found }) }));
import { PointCard } from "./PointCard";

const point = (overrides: Partial<PlacePoint> = {}): PlacePoint => ({ k: "k", c: "native_keypad_safes", n: "Safe", x: 0, y: 0, s: "gtavimap", ...overrides });
const props = (p: PlacePoint) => ({ point: p, meta: { zh: "保险箱", track: true, color: "red" }, onClose: vi.fn(), onToggleFound: vi.fn() });

describe("PointCard", () => {
  it("shows a single code and copies it", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } });
    render(<PointCard {...props(point({ d: "密码 1234" }))} />);
    fireEvent.click(screen.getByRole("button", { name: "复制密码" }));
    expect(await screen.findByRole("button", { name: "已复制" })).toBeTruthy();
  });
  it("lists candidate codes with the label", () => {
    render(<PointCard {...props(point({ d: "可能 1234 或 5678" }))} />);
    expect(screen.getByText("可能的密码")).toBeTruthy();
    expect(screen.getByText("1234")).toBeTruthy();
    expect(screen.getByText("5678")).toBeTruthy();
  });
  it("shows the status tag and no copy button when game sets the code", () => {
    render(<PointCard {...props(point({ d: "密码由游戏设定" }))} />);
    expect(document.querySelector(".status-tag")?.textContent).toBe("密码由游戏设定");
    expect(screen.queryByRole("button", { name: "复制密码" })).toBeNull();
  });
  it("falls back to the district when the name equals the category", () => {
    render(<PointCard {...props(point({ n: "保险箱", a: "Downtown" }))} />);
    expect(screen.getByRole("heading", { name: "Downtown" })).toBeTruthy();
  });
  it("renders the screenshot link with rel=noreferrer", () => {
    render(<PointCard {...props(point({ p: "https://example.com/photo" }))} />);
    expect(screen.getByRole("link", { name: "查看截图" }).getAttribute("rel")).toBe("noreferrer");
  });
  it("reflects found state through aria-pressed", () => {
    state.found = ["k"];
    render(<PointCard {...props(point({ c: "other", tr: true }))} />);
    expect(screen.getByRole("button", { name: /已找到/ }).getAttribute("aria-pressed")).toBe("true");
    state.found = [];
  });
});
