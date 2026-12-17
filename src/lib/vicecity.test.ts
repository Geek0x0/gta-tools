import { afterEach, describe, expect, it, vi } from "vitest";
import { loadVcGangs, loadVcVehicle, buildVcIndex, buildVehicleIndex, findVcGang, findVcVehicle, itemThumb, variantImage, vehicleKey } from "./vicecity";
import type { VcClothing, VcGang } from "./vicecity";

function clothing(over: Partial<VcClothing>): VcClothing {
  return {
    slug: "s",
    name: "Retro Zipped Windbreaker",
    category: "Jackets",
    character: null,
    price: 35,
    price_max: 39,
    image: "main.jpg",
    colours: [],
    url: "https://vice.city/x",
    ...over,
  };
}

const index = buildVcIndex([
  clothing({
    slug: "j",
    character: "Jason",
    image: "jason.jpg",
    colours: [{ name: "Earthy Green", price: 35, image: "jason-green.jpg" }],
  }),
  clothing({
    slug: "l",
    character: "Lucia",
    image: "lucia.jpg",
    colours: [
      { name: "Earthy Green", price: 35, image: "lucia-green.jpg" },
      { name: null, price: null, image: "x.jpg" },
    ],
  }),
  clothing({ slug: "n", name: "No Image", image: null }),
]);

describe("itemThumb", () => {
  it("matches by normalised name", () => {
    expect(itemThumb(index, "retro zipped windbreaker!", null)).toBe("jason.jpg");
  });

  it("prefers the entry for the active character", () => {
    expect(itemThumb(index, "Retro Zipped Windbreaker", "L")).toBe("lucia.jpg");
  });

  it("skips entries without an image", () => {
    const mixed = buildVcIndex([
      clothing({ slug: "j", character: "Jason", image: null }),
      clothing({ slug: "l", character: "Lucia", image: "lucia.jpg" }),
    ]);
    expect(itemThumb(mixed, "Retro Zipped Windbreaker", null)).toBe("lucia.jpg");
    expect(itemThumb(mixed, "Retro Zipped Windbreaker", "J")).toBe("lucia.jpg");
  });

  it("returns null without a match or image", () => {
    expect(itemThumb(index, "Unknown", null)).toBeNull();
    expect(itemThumb(index, "No Image", null)).toBeNull();
  });
});

describe("variantImage", () => {
  it("finds the colour image and prefers the variant character", () => {
    expect(variantImage(index, "Retro Zipped Windbreaker", "Earthy Green", "L")).toBe("lucia-green.jpg");
    expect(variantImage(index, "Retro Zipped Windbreaker", "earthy-green", "J")).toBe("jason-green.jpg");
  });

  it("returns null for an unknown colour", () => {
    expect(variantImage(index, "Retro Zipped Windbreaker", "Pink", null)).toBeNull();
  });
});

describe("findVcGang", () => {
  const gangs: VcGang[] = [{ slug: "k", name: "The Kingfishers", url: "u", members: [], allies: [] }];

  it("matches by normalised name, ignoring a leading article", () => {
    expect(findVcGang(gangs, "the kingfishers")?.slug).toBe("k");
    expect(findVcGang(gangs, "Kingfishers")?.slug).toBe("k");
    expect(findVcGang(gangs, "Fishers")).toBeNull();
  });
});

describe("vehicle matching", () => {
  const v = (slug: string, full_name: string, image: string | null) => ({ slug, name: slug, make: null, full_name, image });
  const index = buildVehicleIndex([
    v("dup-a", "Obey 8F Drafter", null),
    v("dup-b", "Obey 8F Drafter", "b.webp"),
    v("dup-c", "Obey 8F Drafter", "c.webp"),
    v("arc", "Dundreary '93 Arcturus", "arc.webp"),
  ]);

  it("builds an order-independent token key", () => {
    expect(vehicleKey("'93 Dundreary Arcturus")).toBe(vehicleKey("Dundreary '93 Arcturus"));
    expect(vehicleKey("Obey 8F Drafter")).toBe("8f drafter obey");
  });

  it("matches our English name and keeps the first entry that has an image", () => {
    expect(findVcVehicle(index, "'93 Dundreary Arcturus", "Cars")?.slug).toBe("arc");
    expect(findVcVehicle(index, "Obey 8F Drafter", "Cars")?.slug).toBe("dup-b");
    expect(findVcVehicle(index, "Nothing", "Cars")).toBeNull();
  });

  it("skips standout vehicles", () => {
    expect(findVcVehicle(index, "'93 Dundreary Arcturus", "Standout")).toBeNull();
  });
});

describe("vice.city load caching", () => {
  afterEach(() => vi.unstubAllGlobals());
  const ok = (body: unknown) => ({ ok: true, json: async () => body });

  it("retries after a failure, then caches success and shares in-flight requests", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValue(ok({ data: [{ slug: "k" }] }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadVcGangs()).toBeNull();
    const [a, b] = [loadVcGangs(), loadVcGangs()];
    expect(a).toBe(b);
    expect(await a).toEqual([{ slug: "k" }]);
    await loadVcGangs();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries a failed vehicle detail", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("net"))
      .mockResolvedValue(ok({ data: { images: { default: "d.webp" } } }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadVcVehicle("x")).toBeNull();
    expect(await loadVcVehicle("x")).toEqual({ default: "d.webp", configurations: [] });
    await loadVcVehicle("x");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
