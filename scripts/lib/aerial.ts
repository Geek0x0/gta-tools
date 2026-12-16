export const AERIAL_SOURCE_WIDTH = 14336;
export const AERIAL_LEFT_PAD = 1024;
export const AERIAL_WIDTH = AERIAL_SOURCE_WIDTH + AERIAL_LEFT_PAD;
export const AERIAL_HEIGHT = 16384;
export const AERIAL_TILE = 256;
export const AERIAL_MAX_ZOOM = 6;

export function tileGrid(zoom: number): { width: number; height: number; cols: number; rows: number } {
  const div = 2 ** (AERIAL_MAX_ZOOM - zoom);
  const width = AERIAL_WIDTH / div;
  const height = AERIAL_HEIGHT / div;
  return { width, height, cols: Math.ceil(width / AERIAL_TILE), rows: Math.ceil(height / AERIAL_TILE) };
}
