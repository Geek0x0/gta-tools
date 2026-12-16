import { worldToPixel } from "./geo";

export interface ClusterInput {
  k: string;
  x: number;
  y: number;
  color: string;
}

export interface Cluster {
  x: number;
  y: number;
  n: number;
  color: string;
}

export interface Clustering {
  clusters: Cluster[];
  loose: string[];
}

export function clusterPoints(points: ClusterInput[], zoom: number, cell = 72, minSize = 3): Clustering {
  const buckets = new Map<string, { sx: number; sy: number; n: number; colors: Map<string, number>; keys: string[] }>();
  for (const p of points) {
    const [px, py] = worldToPixel(p.x, p.y, zoom);
    const key = `${Math.floor(px / cell)},${Math.floor(py / cell)}`;
    let b = buckets.get(key);
    if (!b) {
      b = { sx: 0, sy: 0, n: 0, colors: new Map(), keys: [] };
      buckets.set(key, b);
    }
    b.sx += p.x;
    b.sy += p.y;
    b.n++;
    b.keys.push(p.k);
    b.colors.set(p.color, (b.colors.get(p.color) ?? 0) + 1);
  }
  const clusters: Cluster[] = [];
  const loose: string[] = [];
  for (const b of buckets.values()) {
    if (b.n < minSize) {
      loose.push(...b.keys);
      continue;
    }
    let color = "";
    let best = 0;
    for (const [c, count] of b.colors) {
      if (count > best) {
        best = count;
        color = c;
      }
    }
    clusters.push({ x: b.sx / b.n, y: b.sy / b.n, n: b.n, color });
  }
  return { clusters, loose };
}
