// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CheatsData } from "../data/types";
import { GuideCheatsPage } from "./GuideCheatsPage";

const dataMock = vi.hoisted(() => ({ loadCheats: vi.fn() }));

vi.mock("../lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/data")>();
  return { ...actual, ...dataMock };
});

const cheats: CheatsData = {
  cheats: [
    {
      id: "c1",
      cat: "Player",
      en: "Test Cheat",
      zh: "测试作弊",
      effect: "测试效果",
      dpad: ["Up", "Down"],
      unlock: "-",
    },
    {
      id: "c2",
      cat: "Player",
      en: "Other Cheat",
      zh: "其他作弊",
      effect: "其他效果",
      dpad: ["Left", "Right"],
      unlock: "-",
    },
  ],
};

const scrollIntoView = vi.fn();

function renderAt(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/guide/cheats" element={<GuideCheatsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  scrollIntoView.mockReset();
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  dataMock.loadCheats.mockResolvedValue(cheats);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("cheat hash deep links", () => {
  it("highlights and scrolls to the cheat named by the hash", async () => {
    renderAt("/guide/cheats#cheat-c1");

    await screen.findByText("测试作弊");
    await waitFor(() => expect(document.getElementById("cheat-c1")?.classList.contains("deep-link-target")).toBe(true));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(document.getElementById("cheat-c2")?.classList.contains("deep-link-target")).toBe(false);
  });

  it("does nothing for a hash that matches no cheat", async () => {
    const { container } = renderAt("/guide/cheats#cheat-missing");

    await screen.findByText("测试作弊");
    expect(document.getElementById("cheat-missing")).toBeNull();
    expect(container.querySelectorAll(".deep-link-target")).toHaveLength(0);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
