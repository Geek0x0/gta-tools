export const WORLD_SIZE_PER_PIXEL = 96;
export const ORIGIN_X = 15872;
export const ORIGIN_Y = 13312;

export function worldToPixel(x: number, y: number, zoom: number): [number, number] {
  const scale = 2 ** zoom;
  return [((x + ORIGIN_X) / WORLD_SIZE_PER_PIXEL) * scale, ((ORIGIN_Y - y) / WORLD_SIZE_PER_PIXEL) * scale];
}

export function markerRadius(zoom: number): number {
  return zoom <= 1 ? 3 : zoom >= 4 ? 6 : zoom + 2;
}

export function landExtent(points: { x: number; y: number }[], pad = 0.06): [[number, number], [number, number]] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const dx = (maxX - minX) * pad;
  const dy = (maxY - minY) * pad;
  return [
    [minY - dy, minX - dx],
    [maxY + dy, maxX + dx],
  ];
}

export function pmTileAddress(z: number, x: number, y: number): { z: number; x: number; y: number } {
  return { z: z + 8, x: 127 * 2 ** z + x, y: 127 * 2 ** z + y };
}
