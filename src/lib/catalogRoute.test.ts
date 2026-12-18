import { describe, expect, it } from "vitest";
import { catalogTabDataNeeds } from "./catalogRoute";

describe("catalogTabDataNeeds", () => {
  it("loads points only for point-backed catalog tabs", () => {
    expect(catalogTabDataNeeds("clothing")).toEqual({ places: true, stores: true });
    expect(catalogTabDataNeeds("watches")).toEqual({ places: true, stores: true });
    expect(catalogTabDataNeeds("vehicles")).toEqual({ places: true, stores: false });
    expect(catalogTabDataNeeds("animals")).toEqual({ places: true, stores: false });
    for (const tab of ["barber", "tattoos", "weapons", "stores", "unknown"]) {
      expect(catalogTabDataNeeds(tab)).toEqual({ places: false, stores: false });
    }
  });
});
