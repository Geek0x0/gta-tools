import type { GuideItem, GuideKind, Mission } from "../data/types.ts";

export const GUIDE_KIND_LABELS: Record<GuideKind, string> = {
  must: "必做",
  missable: "易错过",
  warning: "注意",
  tip: "技巧",
};

export function relatedMissions(item: GuideItem, missions: Mission[]): Mission[] {
  const linked = new Set(item.missions ?? []);
  return missions.filter((m) => linked.has(m.id));
}
