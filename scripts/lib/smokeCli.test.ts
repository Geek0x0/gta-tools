import { describe, expect, it } from "vitest";
import { runSmoke } from "./smokeCli.ts";
describe("runSmoke", () => {
  it("returns 0 when checks pass", async () => { const logs: string[] = []; expect(await runSmoke("url", { log: (m) => logs.push(m), error: () => {} }, async () => [])).toBe(0); expect(logs).toEqual(["smoke ok"]); });
  it("returns 1 and prints each check error", async () => { const errors: string[] = []; expect(await runSmoke("url", { log: () => {}, error: (m) => errors.push(m) }, async () => ["bad", "worse"])).toBe(1); expect(errors).toEqual(["bad", "worse"]); });
});
