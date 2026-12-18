import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const headersFile = readFileSync(resolve(root, "public/_headers"), "utf8");

type HeaderMap = Map<string, string>;
type SectionMap = Map<string, HeaderMap>;

function parseHeaders(source: string): SectionMap {
  const sections: SectionMap = new Map();
  let current: HeaderMap | null = null;

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line.trim() || line.trimStart().startsWith("#")) continue;

    if (!/^\s/.test(line)) {
      current = new Map();
      sections.set(line.trim(), current);
      continue;
    }

    if (!current) throw new Error(`header line outside a section: ${line}`);
    const colon = line.indexOf(":");
    if (colon === -1) throw new Error(`malformed header line: ${line}`);
    const name = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    current.set(name, value);
  }

  return sections;
}

function cspDirectives(csp: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const rawDirective of csp.split(";")) {
    const directive = rawDirective.trim();
    if (!directive) continue;
    const [name, ...values] = directive.split(/\s+/);
    directives.set(name, values);
  }
  return directives;
}

const headers = parseHeaders(headersFile);

describe("static headers config", () => {
  const globalHeaders = headers.get("/*");

  it("sets baseline security headers globally", () => {
    expect(globalHeaders?.get("x-content-type-options")).toBe("nosniff");
    expect(globalHeaders?.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(globalHeaders?.get("permissions-policy")).toBeTruthy();
  });

  it("sets a restrictive content security policy globally", () => {
    const csp = globalHeaders?.get("content-security-policy") ?? "";
    const directives = cspDirectives(csp);

    expect(directives.get("default-src")).toEqual(["'self'"]);
    expect(directives.get("script-src")).toEqual(["'self'"]);
    expect(directives.get("style-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(directives.get("img-src")).toEqual(
      expect.arrayContaining([
        "https://map-tiles.b-cdn.net",
        "https://vice.city",
        "https://gta6help.com",
        "https://gtawardrobe.com",
      ]),
    );
    expect(directives.get("connect-src")).toEqual(
      expect.arrayContaining(["https://vice.city", "https://map-tiles.b-cdn.net"]),
    );
    expect(directives.get("object-src")).toEqual(["'none'"]);
    expect(directives.get("base-uri")).toEqual(["'self'"]);
    expect(directives.get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("caches fingerprinted assets immutably for one year", () => {
    expect(headers.get("/assets/*")?.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
  });

  it.each(["/data/*", "/img/*", "/tiles-aerial/*"])(
    "revalidates %s with a short cache lifetime",
    (path) => {
      expect(headers.get(path)?.get("cache-control")).toBe(
        "public, max-age=300, must-revalidate",
      );
    },
  );

  it("requires revalidation for the HTML entry point", () => {
    expect(headers.get("/index.html")?.get("cache-control")).toBe("no-cache");
  });
});
