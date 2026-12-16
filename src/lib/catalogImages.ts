export const BARBER_IMAGE_CATS = new Set(["hairstyle", "facial-hair", "piercings", "grillz"]);

/** These two placeholder tattoos have no image on GTA Wardrobe or vice.city. */
export const TATTOO_IMAGE_MISSING = new Set(["0x1E7733B6", "0xF8012577"]);

export function localBarberSrc(item: { id: string; cat: string }): string | null {
  return BARBER_IMAGE_CATS.has(item.cat) ? `/img/barber/${item.id}.webp` : null;
}

export function localTattooSrc(id: string | undefined): string | null {
  return id && !TATTOO_IMAGE_MISSING.has(id) ? `/img/tattoos/${id}.webp` : null;
}
