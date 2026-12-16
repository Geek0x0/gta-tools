export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function iconInk(hex: string): string {
  return luminance(hex) > 0.5 ? "rgba(11, 13, 26, 0.7)" : "rgba(255, 255, 255, 0.7)";
}

export function chipBackground(colors: string[]): string {
  const [base, ...overlays] = colors;
  if (overlays.length === 0) return base;
  const stops = [`${base} 0 50%`];
  overlays.forEach((c, i) => {
    stops.push(`${c} ${50 + (50 * i) / overlays.length}% ${50 + (50 * (i + 1)) / overlays.length}%`);
  });
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}
