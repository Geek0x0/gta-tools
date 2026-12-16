import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv.ts";

describe("parseCsv", () => {
  it("handles quoted commas, escaped quotes and CRLF", () => {
    const rows = parseCsv('file,key,name\r\n"A, B (x).webp",x,"Say ""hi"""\r\nplain.webp,y,Plain\r\n');
    expect(rows).toEqual([
      { file: "A, B (x).webp", key: "x", name: 'Say "hi"' },
      { file: "plain.webp", key: "y", name: "Plain" },
    ]);
  });
});
