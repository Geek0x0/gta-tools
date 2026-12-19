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
  loadPlaces: vi.fn(),
}));

vi.mock("../lib/data", () => ({
  useAsync: dataMock.useAsync,
  loadProgressIndex: dataMock.loadProgressIndex,
  loadPlaces: dataMock.loadPlaces,
}));

vi.mock("../lib/vicecity", () => ({
  loadVcGangs: () => new Promise(() => {}),
}));

const index: ProgressIndexData = {
  snapshot: "2026-12-16",
  trackable: { a: ["f0", "f1"] },
  ownable: ["o0", "o1"],
};

const alertMock = vi.fn();

function stubStorage(data = new Map<string, string>()) {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
  return data;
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
  expect(input).toBeTruthy();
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

describe("MorePage import dialog", () => {
  it("opens a confirm dialog with counts and leaves progress unchanged until confirmation", async () => {
    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    renderPage();

    uploadJson(JSON.stringify({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] }));

    const dialog = await screen.findByRole("dialog", { name: "确认导入进度" });
    expect(within(dialog).getByText("确认导入进度")).toBeTruthy();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.textContent).toContain("1 个已找到点位");
    expect(dialog.textContent).toContain("1 件已拥有物品");
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    expect(alertMock).not.toHaveBeenCalled();
  });

  it("merges incoming progress on 合并导入 and closes the dialog", async () => {
    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    renderPage();

    uploadJson(JSON.stringify({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] }));
    const dialog = await screen.findByRole("dialog", { name: "确认导入进度" });
    fireEvent.click(within(dialog).getByRole("button", { name: "合并导入" }));

    expect(exportJson()).toEqual({
      app: "gta-tools",
      version: 1,
      found: ["f0", "f1"],
      owned: ["o0", "o1"],
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(alertMock).toHaveBeenCalledWith("导入成功");
  });

  it("replaces progress with incoming only on 覆盖导入", async () => {
    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    renderPage();

    uploadJson(JSON.stringify({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] }));
    const dialog = await screen.findByRole("dialog", { name: "确认导入进度" });
    fireEvent.click(within(dialog).getByRole("button", { name: "覆盖导入" }));

    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(alertMock).toHaveBeenCalledWith("导入成功");
  });

  it("closes without changes on 取消", async () => {
    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    renderPage();

    uploadJson(JSON.stringify({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] }));
    const dialog = await screen.findByRole("dialog", { name: "确认导入进度" });
    fireEvent.click(within(dialog).getByRole("button", { name: "取消" }));

    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(alertMock).not.toHaveBeenCalled();
  });

  it("focuses the first dialog button when the import dialog opens and keeps Tab inside", async () => {
    renderPage();

    uploadJson(JSON.stringify({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] }));
    const dialog = await screen.findByRole("dialog", { name: "确认导入进度" });
    const merge = within(dialog).getByRole("button", { name: "合并导入" });
    const cancel = within(dialog).getByRole("button", { name: "取消" });

    await waitFor(() => expect(document.activeElement).toBe(merge));

    cancel.focus();
    fireEvent.keyDown(cancel, { key: "Tab" });
    expect(document.activeElement).toBe(merge);
  });

  it("closes on Escape without changes and restores focus to the import button", async () => {
    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    renderPage();
    const importButton = screen.getByRole("button", { name: "导入进度" });

    uploadJson(JSON.stringify({ app: "gta-tools", version: 1, found: ["f1"], owned: ["o1"] }));
    const dialog = await screen.findByRole("dialog", { name: "确认导入进度" });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    expect(alertMock).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(importButton));
  });

  it("alerts 文件格式不正确 for invalid JSON or payload shape and does not open the dialog", async () => {
    renderPage();

    uploadJson("{not json");
    await waitFor(() => expect(alertMock).toHaveBeenCalledWith("文件格式不正确"));
    expect(screen.queryByRole("dialog")).toBeNull();

    alertMock.mockClear();
    uploadJson(JSON.stringify({ app: "other", version: 1, found: [], owned: [] }));
    await waitFor(() => expect(alertMock).toHaveBeenCalledWith("文件格式不正确"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("MorePage storage and backup status", () => {
  it("shows 尚未导出, updates the timestamp after export, and shows 本地浏览器", () => {
    importJson({ app: "gta-tools", version: 1, found: ["f0"], owned: ["o0"] });
    const createObjectURL = vi.fn(() => "blob:mock");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    renderPage();

    expect(screen.getByText("本地浏览器")).toBeTruthy();
    expect(screen.getByText("上次导出：尚未导出")).toBeTruthy();
    expect(screen.getByText(/建议导出进度备份/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "导出进度" }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock");
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/^上次导出：\d{4}-\d{2}-\d{2}T/)).toBeTruthy();
    expect(screen.queryByText("上次导出：尚未导出")).toBeNull();
    expect(screen.queryByText(/建议导出进度备份/)).toBeNull();
  });

  it("shows 本地存储不可用 when storage error is set", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    toggleFound("f0");

    renderPage();

    expect(screen.getByText("本地存储不可用")).toBeTruthy();
    expect(screen.queryByText("本地浏览器")).toBeNull();
  });
});
