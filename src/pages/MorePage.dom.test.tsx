// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressIndexData } from "../data/types";
import { exportJson, importJson, reset, toggleFound } from "../lib/store";
import { MorePage } from "./MorePage";

const dataMock = vi.hoisted(() => ({
  useAsync: vi.fn(),
  loadProgressIndex: vi.fn(),
}));

vi.mock("../lib/data", () => dataMock);
vi.mock("../lib/vicecity", () => ({ loadVcGangs: () => new Promise(() => {}) }));

const index: ProgressIndexData = {
  snapshot: "2026-12-16",
  trackable: { a: ["f0", "f1"] },
  ownable: ["o0", "o1"],
};
const alertMock = vi.fn();

function stubStorage(throwsOnWrite = false) {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (throwsOnWrite) throw new Error("quota");
      data.set(key, value);
    },
  });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <MorePage />
    </MemoryRouter>,
  );
}

function uploadJson(text: string) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([text], "progress.json", { type: "application/json" });
  fireEvent.change(input, { target: { files: [file] } });
}

beforeEach(() => {
  stubStorage();
  reset();
  alertMock.mockClear();
  vi.stubGlobal("alert", alertMock);
  dataMock.useAsync.mockReturnValue({ data: index, error: false, loading: false, retry: vi.fn() });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("MorePage storage and import", () => {
  it("warns when localStorage rejects progress writes", () => {
    stubStorage(true);
    toggleFound("f0");

    renderPage();

    expect(screen.getByText("本地存储不可用")).toBeTruthy();
    expect(screen.queryByText("本地浏览器")).toBeNull();
  });

  it("rejects an invalid import file", async () => {
    renderPage();

    uploadJson("{not json");

    await waitFor(() => expect(alertMock).toHaveBeenCalledWith("文件格式不正确"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["合并导入", ["f0", "f1"], ["o0", "o1"]],
    ["覆盖导入", ["f1"], ["o1"]],
  ] as const)("applies %s after confirmation", async (action, found, owned) => {
    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    renderPage();
    uploadJson(JSON.stringify({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] }));

    const dialog = await screen.findByRole("dialog", { name: "确认导入进度" });
    fireEvent.click(within(dialog).getByRole("button", { name: action }));

    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found, owned });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(alertMock).toHaveBeenCalledWith("导入成功");
  });
});
