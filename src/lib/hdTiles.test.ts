import { afterEach, describe, expect, it, vi } from "vitest";
import { HD_ARCHIVES, HD_PROBE_TIMEOUT_MS, effectiveBase, hdKindForBase, probeHdArchive } from "./hdTiles";
import type { HdKind } from "./hdTiles";
import type { BaseMap } from "./store";

type ProbeArchive = {
  getZxy(z: number, x: number, y: number, signal?: AbortSignal): Promise<unknown>;
};

function archiveWith(fn: ProbeArchive["getZxy"]): ProbeArchive {
  return { getZxy: fn };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("hdKindForBase", () => {
  it("maps basemaps to day/night archive kinds", () => {
    expect(hdKindForBase("map")).toBe("day");
    expect(hdKindForBase("night")).toBe("night");
    expect(hdKindForBase("aerial")).toBeNull();
    expect(HD_ARCHIVES.day).toContain("day_v4.pmtiles");
    expect(HD_ARCHIVES.night).toContain("night_v4.pmtiles");
  });
});

describe("effectiveBase", () => {
  it("falls back to aerial when the stored basemap's archive failed", () => {
    expect(effectiveBase("map", { day: true })).toBe("aerial");
    expect(effectiveBase("night", { night: true })).toBe("aerial");
  });

  it("scopes failures to their own archive kind", () => {
    expect(effectiveBase("night", { day: true })).toBe("night");
    expect(effectiveBase("map", { night: true })).toBe("map");
  });

  it("leaves an aerial selection alone and returns stored when nothing failed", () => {
    const failures: Partial<Record<HdKind, boolean>> = { day: true, night: true };
    expect(effectiveBase("aerial", failures)).toBe("aerial");
    const storeds: BaseMap[] = ["map", "night", "aerial"];
    for (const stored of storeds) expect(effectiveBase(stored, {})).toBe(stored);
  });
});

describe("probeHdArchive", () => {
  it("probes the requested archive tile and returns false on failure", async () => {
    const kinds: HdKind[] = [];
    const calls: [number, number, number][] = [];
    const archives: Record<HdKind, ProbeArchive> = {
      day: archiveWith(async (z, x, y) => {
        calls.push([z, x, y]);
        return { data: new ArrayBuffer(1) };
      }),
      night: archiveWith(async () => null),
    };
    const getArchive = (kind: HdKind): ProbeArchive => {
      kinds.push(kind);
      return archives[kind];
    };

    await expect(probeHdArchive("day", getArchive)).resolves.toBe(true);
    expect(kinds).toEqual(["day"]);
    expect(calls).toEqual([[0, 0, 0]]);

    await expect(probeHdArchive("night", getArchive)).resolves.toBe(false);
    expect(kinds).toEqual(["day", "night"]);

    const throwing = archiveWith(async () => {
      throw new Error("network down");
    });
    await expect(probeHdArchive("day", () => throwing)).resolves.toBe(false);
  });

  it("probes day and night independently", async () => {
    const archives: Record<HdKind, ProbeArchive> = {
      day: archiveWith(async () => {
        throw new Error("day archive unavailable");
      }),
      night: archiveWith(async () => ({ data: new ArrayBuffer(1) })),
    };
    const getArchive = (kind: HdKind): ProbeArchive => archives[kind];

    await expect(probeHdArchive("day", getArchive)).resolves.toBe(false);
    await expect(probeHdArchive("night", getArchive)).resolves.toBe(true);
  });

  it("times out a stalled probe and aborts its signal", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const stalled = archiveWith((_z, _x, _y, s) => {
      signal = s;
      return new Promise((_resolve, reject) => {
        s?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    });

    const probe = probeHdArchive("night", () => stalled);
    await vi.advanceTimersByTimeAsync(HD_PROBE_TIMEOUT_MS);

    await expect(probe).resolves.toBe(false);
    expect(signal?.aborted).toBe(true);
  });
});
