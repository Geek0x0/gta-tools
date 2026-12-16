export type SafeStatus = "code" | "candidates" | "none" | "game" | "unknown";

export interface SafeInfo {
  codes: string[];
  status: SafeStatus;
  label: string;
}

const LABELS: Record<SafeStatus, string> = {
  code: "",
  candidates: "可能的密码",
  none: "未设置密码",
  game: "密码由游戏设定",
  unknown: "无密码信息",
};

export function parseSafe(d: string): SafeInfo {
  const codes = d.match(/\d{3,}/g) ?? [];
  let status: SafeStatus;
  if (codes.length === 1) status = "code";
  else if (codes.length > 1) status = "candidates";
  else if (d.includes("未设置密码")) status = "none";
  else if (d.includes("由游戏设定")) status = "game";
  else status = "unknown";
  return { codes, status, label: status === "code" ? (codes[0] ?? "") : LABELS[status] };
}
