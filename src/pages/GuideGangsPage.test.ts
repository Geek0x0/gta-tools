import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GangsData } from "../data/types";
import type { VcGang } from "../lib/vicecity";
import { GuideGangsPage } from "./GuideGangsPage";

const state = vi.hoisted(() => ({ vc: null as VcGang[] | null }));

const dataMock = vi.hoisted(() => ({
  useAsync: vi.fn(),
  loadGangs: vi.fn(),
}));

const vcMock = vi.hoisted(() => ({
  findVcGang: vi.fn(),
  loadVcGangs: vi.fn(),
}));

vi.mock("../lib/data", () => dataMock);
vi.mock("../lib/vicecity", () => vcMock);

vi.mock("react-router", async () => {
  const React = await import("react");
  return {
    Link: ({
      to,
      children,
      ...rest
    }: {
      to: string;
      children?: React.ReactNode;
      [key: string]: unknown;
    }) => React.createElement("a", { href: to, ...rest }, children),
  };
});

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: () => [state.vc, vi.fn()],
    useEffect: () => {},
  };
});

const gangs: GangsData = {
  gangs: [
    {
      en: "The Kingfishers",
      zh: "翠鸟帮",
      ops: [
        {
          id: "op1",
          en: "Docks",
          zh: "码头",
          desc: "A quiet dock.",
          valuables: 1,
          place: null,
        },
      ],
    },
  ],
};

afterEach(() => {
  vi.clearAllMocks();
  state.vc = null;
});

describe("GuideGangsPage", () => {
  it("renders LeonidaPedia credit when vice.city gang data is unavailable", () => {
    dataMock.useAsync.mockReturnValue({ data: gangs, error: false, loading: false, retry: vi.fn() });

    const html = renderToStaticMarkup(createElement(GuideGangsPage));

    expect(html).toContain("Data from");
    expect(html).toContain("LeonidaPedia");
    expect(html).toContain('href="https://leonidapedia.wiki/downloads/"');
    expect(html).not.toContain("Online images and character index from");
  });

  it("credits both LeonidaPedia and vice.city when vice.city gang data is available", () => {
    const vcGang: VcGang = {
      slug: "kingfishers",
      name: "The Kingfishers",
      url: "https://vice.city/gangs/k",
      members: [],
      allies: [],
    };
    state.vc = [vcGang];
    vcMock.findVcGang.mockReturnValue(vcGang);
    dataMock.useAsync.mockReturnValue({ data: gangs, error: false, loading: false, retry: vi.fn() });

    const html = renderToStaticMarkup(createElement(GuideGangsPage));

    expect(html).toContain("LeonidaPedia");
    expect(html).toContain('href="https://leonidapedia.wiki/downloads/"');
    expect(html).toContain("Online images and character index from");
    expect(html).toContain('href="https://vice.city"');
  });
});
