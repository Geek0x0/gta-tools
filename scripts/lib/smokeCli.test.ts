import { describe, expect, it } from "vitest";
import { runSmoke } from "./smokeCli.ts";

describe("runSmoke", () => {
  it("returns 0 when checks pass", async () => {
    const logs: string[] = [];
    const code = await runSmoke(
      "url",
      { log: (message) => logs.push(message), error: () => {} },
      async () => [],
    );

    expect(code).toBe(0);
    expect(logs).toEqual(["smoke ok"]);
  });

  it("returns 1 and prints each check error", async () => {
    const errors: string[] = [];
    const code = await runSmoke(
      "url",
      { log: () => {}, error: (message) => errors.push(message) },
      async () => ["bad", "worse"],
    );

    expect(code).toBe(1);
    expect(errors).toEqual(["bad", "worse"]);
  });
});
