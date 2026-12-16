import type { Store } from "../data/types";

export interface Brand {
  name: string;
  stores: Store[];
  cats: string[];
}

export function groupBrands(stores: Store[], unnamed = "未命名服装店"): Brand[] {
  const map = new Map<string, Brand>();
  for (const s of stores) {
    let b = map.get(s.brand);
    if (!b) {
      b = { name: s.brand, stores: [], cats: [] };
      map.set(s.brand, b);
    }
    b.stores.push(s);
    for (const c of s.cats) if (!b.cats.includes(c)) b.cats.push(c);
  }
  const all = [...map.values()];
  return [...all.filter((b) => b.name !== unnamed), ...all.filter((b) => b.name === unnamed)];
}

export function brandMatchesType(b: Brand, type: string): boolean {
  return type === "all" || b.stores.some((s) => s.type === type);
}
