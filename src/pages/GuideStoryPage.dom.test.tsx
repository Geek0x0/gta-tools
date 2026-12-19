import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoryData, StoryGuideData } from "../data/types";
import { GuideStoryPage } from "./GuideStoryPage";

const storyFixture: StoryData = {
  chapters: [
    { n: 1, en: "Chapter One", missions: [
      { id: "mission-1a", en: "Mission One", zh: "第一章任务一", desc: "第一章描述一", obj: ["目标一"] },
      { id: "mission-1b", en: "Mission Two", zh: "第一章任务二", desc: "第一章描述二", obj: ["目标二"] },
    ] },
    { n: 2, en: "Chapter Two", missions: [
      { id: "mission-2a", en: "Mission Three", zh: "第二章任务一", desc: "第二章描述一", obj: ["目标三"] },
      { id: "mission-2b", en: "Mission Four", zh: "第二章任务二", desc: "第二章描述二", obj: ["目标四"] },
    ] },
  ],
};
const guideFixture: StoryGuideData = {
  updated: "2026-12-16",
  chapters: [{ n: 1, items: [
    { id: "guide-1", kind: "must", title: "第一条提示", body: "提示内容一", missions: ["mission-1a"], sources: [{ title: "来源一", author: "作者一", noteId: "note-1" }] },
    { id: "guide-2", kind: "warning", title: "第二条提示", body: "提示内容二", missions: ["mission-1b"], sources: [{ title: "来源二", author: "作者二", noteId: "note-2" }] },
  ] }],
};

const state = vi.hoisted(() => ({
  story: null as StoryData | null,
  guide: null as StoryGuideData | null,
  errors: { story: false, guide: false },
}));
state.story = storyFixture;
state.guide = guideFixture;
vi.mock("../lib/data", () => ({
  loadStory: () => "story",
  loadStoryGuide: () => "guide",
  useAsync: (loader: () => string) => {
    const key = loader() as "story" | "guide";
    return { data: state.errors[key] ? null : state[key], loading: false, error: state.errors[key], retry: () => {} };
  },
}));

function renderPage() {
  return render(<MemoryRouter><GuideStoryPage /></MemoryRouter>);
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
});

afterEach(() => {
  state.errors.story = false;
  state.errors.guide = false;
});

describe("GuideStoryPage", () => {
  it("switches chapters through the tabs", () => {
    renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "第2章" }));
    expect(screen.getByText("第二章任务一")).toBeTruthy();
    expect(screen.getByText("第二章任务二")).toBeTruthy();
    expect(screen.queryByText("第一章任务一")).toBeNull();
  });

  it("expands mission objectives and reflects aria-expanded", () => {
    renderPage();
    expect(screen.getByText("第一条提示")).toBeTruthy();
    const button = screen.getAllByRole("button", { name: /任务目标/ })[0];
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("目标一")).toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("目标一")).toBeTruthy();
    expect(screen.getByText("提示内容一")).toBeTruthy();
  });

  it("shows a source label instead of the raw note id", () => {
    renderPage();
    const label = screen.getAllByText("小红书")[0];
    expect(label.getAttribute("title")).toContain("note-1");
    expect(screen.queryByText("note-1")).toBeNull();
  });

  it("keeps story content when the guide loader fails", () => {
    state.errors.guide = true;
    renderPage();
    expect(screen.getByRole("button", { name: "重试" })).toBeTruthy();
    expect(screen.getByText("第一章任务一")).toBeTruthy();
  });

  it("shows the story error state when the story loader fails", () => {
    state.errors.story = true;
    renderPage();
    expect(screen.getByRole("alert").textContent).toContain("数据加载失败");
    expect(screen.queryByText("第一章任务一")).toBeNull();
  });
});
