import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VcCredit } from "./VcCredit";

function text(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

describe("VcCredit", () => {
  it("renders LeonidaPedia data attribution and link", () => {
    const html = renderToStaticMarkup(createElement(VcCredit, { leonida: true }));

    expect(text(html)).toContain("Data from LeonidaPedia");
    expect(html).toContain('href="https://leonidapedia.wiki/downloads/"');
  });

  it("renders vi-data colour swatch attribution and link", () => {
    const html = renderToStaticMarkup(createElement(VcCredit, { viData: true }));

    expect(text(html)).toContain("Colour swatches from vi-data");
    expect(html).toContain('href="https://github.com/ragetools/vi-data"');
  });

  it("renders vice.city online supplemental attribution and link", () => {
    const html = renderToStaticMarkup(createElement(VcCredit, { vc: true }));

    expect(text(html)).toContain("Online images and character index from vice.city");
    expect(html).toContain('href="https://vice.city"');
  });

  it("keeps watch, clothing, barber, and tattoo credits and links", () => {
    const html = renderToStaticMarkup(
      createElement(VcCredit, { watch: true, clothing: true, barber: true, tattoo: true }),
    );
    const copy = text(html);

    expect(copy).toContain("Watch images from GTA6Help and GTA Wardrobe");
    expect(copy).toContain("Clothing images from GTA6Help");
    expect(copy).toContain("Barber and tattoo images from GTA Wardrobe and vice.city");
    expect(html).toContain('href="https://gta6help.com"');
    expect(html).toContain('href="https://gtawardrobe.com"');
    expect(html).toContain('href="https://vice.city"');

    const barber = text(renderToStaticMarkup(createElement(VcCredit, { barber: true })));
    expect(barber).toContain("Barber images from GTA Wardrobe and vice.city");

    const tattoo = text(renderToStaticMarkup(createElement(VcCredit, { tattoo: true })));
    expect(tattoo).toContain("Tattoo images from GTA Wardrobe and vice.city");
  });

  it("renders no credits by default", () => {
    expect(renderToStaticMarkup(createElement(VcCredit))).toBe("");
  });
});
