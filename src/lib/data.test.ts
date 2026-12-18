import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchJson, loadPlaces, loadProgressIndex, loadSearchIndex, REQUEST_TIMEOUT_MS } from "./data";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("fetchJson", () => {
  it("fetches and parses JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ a: 1 }) })));
    await expect(fetchJson("x")).resolves.toEqual({ a: 1 });
  });

  it("throws on non-OK response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })));
    await expect(fetchJson("x")).rejects.toThrow("x: 500");
  });

  it("aborts and rejects as timeout after the deadline", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        signal = init?.signal ?? undefined;
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      }),
    );

    const promise = fetchJson("x");
    const assertion = expect(promise).rejects.toThrow("x: timeout");
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    await assertion;
    expect(signal?.aborted).toBe(true);
  });

  it("does not cache a rejected load", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ places: [] }) });
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadPlaces()).rejects.toThrow("network down");
    await expect(loadPlaces()).resolves.toEqual({ places: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects an invalid progress index shape", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ snapshot: 1 }) })));
    await expect(loadProgressIndex()).rejects.toThrow("progress-index: invalid shape");
  });

  it("rejects an invalid search index shape", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ version: 1, snapshot: "x", docs: [["z"]] }) })));
    await expect(loadSearchIndex()).rejects.toThrow("search-index: invalid shape");
  });
});
