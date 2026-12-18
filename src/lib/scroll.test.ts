import { describe, expect, it } from "vitest";
import { scrollIntent } from "./scroll";

describe("scrollIntent", () => {
  it("keeps scroll for same-path navigation and resets only on path changes", () => {
    expect(scrollIntent("/catalog/clothing", "/catalog/clothing", "PUSH")).toBe("keep");
    expect(scrollIntent("/catalog/clothing", "/catalog/clothing", "REPLACE")).toBe("keep");
    expect(scrollIntent("/catalog/clothing", "/catalog/clothing", "POP")).toBe("keep");
    expect(scrollIntent("/catalog/clothing", "/catalog/vehicles", "PUSH")).toBe("reset");
    expect(scrollIntent("/catalog/vehicles", "/catalog/clothing", "POP")).toBe("restore");
  });
});
