export function price(p: number | null): string {
  return p == null ? "\u2014" : `$${p.toLocaleString("en-US")}`;
}

export function priceRange(prices: (number | null)[]): string {
  const ps = prices.filter((p): p is number => p != null);
  if (ps.length === 0) return price(null);
  const lo = Math.min(...ps);
  const hi = Math.max(...ps);
  return lo === hi ? price(lo) : `${price(lo)} - ${price(hi)}`;
}
