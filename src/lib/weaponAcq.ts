import type { WeaponAcquisition } from "../data/types";

export const ACQ_KIND_LABELS: Record<WeaponAcquisition["kind"], string> = {
  buy: "购买",
  found: "拾取",
  taken: "夺取",
  base: "基础",
  gift: "赠送",
  mission: "任务",
};

export function formatWeaponPrice(price: number | null): string {
  return price === null ? "无公开售价" : "$" + price.toLocaleString("en-US");
}

export interface WeaponSource {
  href?: string;
  label: string;
}

/**
 * Pick the single source line shown in the detail block. A real https URL wins
 * over the shop token because it is verifiable; the token is only ever a label,
 * never a link.
 */
export function formatWeaponSource(sources: string[]): WeaponSource {
  const href = sources.find((source) => source.startsWith("https://"));
  if (href) return { href, label: "来源" };
  if (sources.includes("game:shop_items")) return { label: "游戏商店数据" };
  return { label: "" };
}