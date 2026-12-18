import type { PlacePoint } from "../data/types";
import { SAFES_CATEGORY } from "./guide";
import { parseSafe } from "./safe";

export function codesForPoint(point: PlacePoint): string[] {
  if (point.code) return [point.code];
  if (point.c !== SAFES_CATEGORY || !point.d) return [];
  const safe = parseSafe(point.d);
  return safe.status === "code" || safe.status === "candidates" ? safe.codes : [];
}
