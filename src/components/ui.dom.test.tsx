import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FiltersProps } from "./ui";
import { Progress, Paged, TabLayout, Tabs, Toggle, useMediaQuery } from "./ui";
import { stubMatchMedia } from "../test/matchMedia";

afterEach(() => vi.unstubAllGlobals());
beforeEach(() => vi.stubGlobal("ResizeObserver", class {
  observe() {}
  disconnect() {}
}));

export const filtersFixture = (overrides: Partial<FiltersProps> = {}): FiltersProps => ({
  search: "",
  onSearch: vi.fn(),
  groups: [{
    id: "type",
    label: "类型",
    options: [{ id: "all", label: "全部" }, { id: "safe", label: "保险箱" }],
    value: "safe",
    onChange: vi.fn(),
  }],
  toggles: [{ id: "owned", label: "已拥有", checked: true, onChange: vi.fn() }],
  resultCount: 3,
  ...overrides,
});

describe("shared UI", () => {
  it("renders progress proportional to value and total", () => {
    render(<Progress value={2} total={4} />);
    expect(document.querySelector(".progress i")?.getAttribute("style")).toContain("50%");
  });

  it("toggles a checkbox through label click", () => {
    const onChange = vi.fn();
    render(<Toggle checked={false} onChange={onChange} label="已拥有" />);
    const checkbox = screen.getByRole("checkbox", { name: "已拥有" });
    fireEvent.click(checkbox.closest("label")!);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("switches tabs by click and exposes aria-selected", () => {
    function Harness() {
      const [value, setValue] = useState("one");
      return <Tabs options={[{ id: "one", label: "一" }, { id: "two", label: "二" }]} value={value} onChange={setValue} />;
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("tab", { name: "二" }));
    expect(screen.getByRole("tab", { name: "二" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "一" }).getAttribute("aria-selected")).toBe("false");
  });

  it("pages items and appends more on 加载更多", () => {
    const onMore = vi.fn();
    render(<Paged items={["a", "b", "c"]} limit={2} onMore={onMore} className="items">{(x) => <span key={x}>{x}</span>}</Paged>);
    expect(screen.getByText("a")).toBeTruthy();
    expect(screen.queryByText("c")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "加载更多" }));
    expect(onMore).toHaveBeenCalledOnce();
  });

  it("uses useMediaQuery results from matchMedia", () => {
    stubMatchMedia(1200);
    function Harness() { return <output>{String(useMediaQuery("(min-width: 900px)"))}</output>; }
    render(<Harness />);
    expect(screen.getByText("true")).toBeTruthy();
  });

  it("shows the mobile filter sheet and closes with 查看 N 项", () => {
    stubMatchMedia(400);
    render(<MemoryRouter><TabLayout filters={filtersFixture()}><p>结果</p></TabLayout></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "筛选" }));
    expect(screen.getByRole("dialog", { name: "筛选" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "查看 3 项" }));
    expect(screen.queryByRole("dialog", { name: "筛选" })).toBeNull();
  });

  it("clears every filter with 清除", () => {
    stubMatchMedia(400);
    const filters = filtersFixture();
    render(<MemoryRouter><TabLayout filters={filters}><p>结果</p></TabLayout></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "筛选" }));
    fireEvent.click(screen.getByRole("button", { name: "清除" }));
    expect(filters.groups[0].onChange).toHaveBeenCalledWith("all");
    expect(filters.toggles?.[0].onChange).toHaveBeenCalledWith(false);
  });

  it("renders a detail aside on wide screens and a sheet below 1100", () => {
    const detail = { content: <p>详情内容</p>, onClose: vi.fn(), label: "详情" };
    stubMatchMedia(1200);
    const wide = render(<MemoryRouter><TabLayout detail={detail}><p>结果</p></TabLayout></MemoryRouter>);
    expect(wide.container.querySelector("aside.detail")).toBeTruthy();
    wide.unmount();

    stubMatchMedia(1000);
    const narrow = render(<MemoryRouter><TabLayout detail={detail}><p>结果</p></TabLayout></MemoryRouter>);
    expect(screen.getByRole("dialog", { name: "详情" })).toBeTruthy();
  });
});
