export function variantLabels(types: (string | null)[], zh: Record<string, string>): string[] {
  const base = types.map((t) => (t ? (zh[t] ?? t) : "标准"));
  const total = new Map<string, number>();
  for (const b of base) total.set(b, (total.get(b) ?? 0) + 1);
  const seen = new Map<string, number>();
  return base.map((b) => {
    if (total.get(b) === 1) return b;
    const n = (seen.get(b) ?? 0) + 1;
    seen.set(b, n);
    return `${b} ${n}`;
  });
}
