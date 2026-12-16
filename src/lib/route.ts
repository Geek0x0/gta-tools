export interface RoutePoint {
  k: string;
  x: number;
  y: number;
}

const MAX_PASSES = 50;

function dist(a: RoutePoint, b: RoutePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function routeLength(points: RoutePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return total;
}

export function buildRoute(points: RoutePoint[], startKey?: string): string[] {
  if (points.length === 0) return [];
  let start = startKey === undefined ? -1 : points.findIndex((p) => p.k === startKey);
  if (start < 0) {
    start = 0;
    points.forEach((p, i) => {
      const best = points[start];
      if (p.y > best.y || (p.y === best.y && p.x < best.x)) start = i;
    });
  }

  const left = points.map((_, i) => i).filter((i) => i !== start);
  const path: RoutePoint[] = [points[start]];
  while (left.length) {
    const last = path[path.length - 1];
    let bestAt = 0;
    let bestDist = Infinity;
    left.forEach((idx, at) => {
      const d = dist(last, points[idx]);
      if (d < bestDist) {
        bestDist = d;
        bestAt = at;
      }
    });
    path.push(points[left.splice(bestAt, 1)[0]]);
  }

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let improved = false;
    for (let i = 1; i < path.length - 1; i++) {
      for (let j = i + 1; j < path.length; j++) {
        const before = dist(path[i - 1], path[i]) + (j + 1 < path.length ? dist(path[j], path[j + 1]) : 0);
        const after = dist(path[i - 1], path[j]) + (j + 1 < path.length ? dist(path[i], path[j + 1]) : 0);
        if (after < before - 1e-9) {
          path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse());
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return path.map((p) => p.k);
}

export function nextRouteStop(stops: string[], currentKey: string): string | null {
  return stops.find((k) => k !== currentKey) ?? null;
}
