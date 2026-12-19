export interface Pt {
  x: number;
  y: number;
}
/** Region of the map hidden by overlays: above `top` (search/chip bar) and the card column from `card.top` down. */
export interface Obstruction {
  size: Pt;
  top: number;
  card: { left: number; right: number; top: number } | null;
}

const MARGIN = 12;

export function isClear(p: Pt, { size, top, card }: Obstruction): boolean {
  if (p.x < MARGIN || p.x > size.x - MARGIN || p.y < top + MARGIN || p.y > size.y - MARGIN) return false;
  return !(card && p.x >= card.left - MARGIN && p.x <= card.right + MARGIN && p.y >= card.top - MARGIN);
}

/** Where a selected point should sit: map centre if clear, else the middle of the band above the card. */
export function clearTarget(o: Obstruction): Pt {
  const centre = { x: o.size.x / 2, y: o.size.y / 2 };
  if (isClear(centre, o)) return centre;
  return { x: centre.x, y: (o.top + (o.card ? o.card.top : o.size.y)) / 2 };
}
