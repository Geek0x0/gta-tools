import type { BaseMap } from "./store";

const HD_TILE_BASE = "https://map-tiles.b-cdn.net/assets/gtavi";

export const HD_ARCHIVES = {
  day: `${HD_TILE_BASE}/day_v4.pmtiles`,
  night: `${HD_TILE_BASE}/night_v4.pmtiles`,
} as const;

export type HdKind = keyof typeof HD_ARCHIVES;

export const HD_PROBE_TIMEOUT_MS = 5_000;

export function hdKindForBase(base: "map" | "night" | "aerial"): HdKind | null {
  return base === "aerial" ? null : base === "night" ? "night" : "day";
}

export function effectiveBase(stored: BaseMap, failed: Partial<Record<HdKind, boolean>>): BaseMap {
  const kind = hdKindForBase(stored);
  return kind && failed[kind] ? "aerial" : stored;
}

export async function probeHdArchive(
  kind: HdKind,
  getArchive: (kind: HdKind) => {
    getZxy(z: number, x: number, y: number, signal?: AbortSignal): Promise<unknown>;
  },
  timeoutMs = HD_PROBE_TIMEOUT_MS,
): Promise<boolean> {
  const controller = new AbortController();
  const timeout = new Promise<never>((_resolve, reject) => {
    const timer = setTimeout(() => {
      controller.abort();
      reject(new Error("HD archive probe timed out"));
    }, timeoutMs);
    controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  });
  try {
    const tile = await Promise.race([getArchive(kind).getZxy(0, 0, 0, controller.signal), timeout]);
    return Boolean(tile);
  } catch {
    return false;
  } finally {
    controller.abort();
  }
}
