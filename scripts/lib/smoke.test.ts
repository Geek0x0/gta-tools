import { describe, expect, it } from "vitest";
import { smokeChecks } from "./smoke.ts";

const BASE = "https://example.test";

type Route = {
  status: number;
  body: string;
  contentType?: string;
};

function fakeFetch(routes: Record<string, Route>): typeof fetch {
  return (async (input: Parameters<typeof fetch>[0]) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const route = routes[new URL(url).pathname];
    if (!route) return new Response("not found", { status: 404 });
    return new Response(route.body, {
      status: route.status,
      headers: { "content-type": route.contentType ?? "application/json" },
    });
  }) as typeof fetch;
}

function healthyRoutes(): Record<string, Route> {
  return {
    "/": {
      status: 200,
      body: '<!doctype html><html><body><div id="root"></div></body></html>',
      contentType: "text/html",
    },
    "/data/places.json": {
      status: 200,
      body: JSON.stringify({ points: [{ id: "place-1" }] }),
    },
    "/favicon.svg": {
      status: 200,
      body: "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>",
      contentType: "image/svg+xml",
    },
    "/api/vc/gangs/": {
      status: 503,
      body: JSON.stringify({ error: { code: "upstream_error" } }),
    },
  };
}

describe("smokeChecks", () => {
  it("returns no errors for a healthy deploy with structured Worker error", async () => {
    const errors = await smokeChecks(BASE, fakeFetch(healthyRoutes()));
    expect(errors).toEqual([]);
  });

  it("accepts structured Worker success payload with data array", async () => {
    const routes = healthyRoutes();
    routes["/api/vc/gangs/"] = {
      status: 200,
      body: JSON.stringify({ data: [] }),
    };
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors).toEqual([]);
  });

  it("accepts structured Worker success payload with gangs array key", async () => {
    const routes = healthyRoutes();
    routes["/api/vc/gangs/"] = {
      status: 200,
      body: JSON.stringify({ gangs: [] }),
    };
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors).toEqual([]);
  });

  it("reports missing places data", async () => {
    const routes = healthyRoutes();
    delete routes["/data/places.json"];
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((error) => error.includes("/data/places.json"))).toBe(true);
  });

  it("reports places data without a non-empty points array", async () => {
    const routes = healthyRoutes();
    routes["/data/places.json"] = {
      status: 200,
      body: JSON.stringify({ points: [] }),
    };
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors.some((error) => error.includes("/data/places.json"))).toBe(true);
  });

  it("reports missing favicon", async () => {
    const routes = healthyRoutes();
    delete routes["/favicon.svg"];
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((error) => error.includes("/favicon.svg"))).toBe(true);
  });

  it("reports homepage missing root element", async () => {
    const routes = healthyRoutes();
    routes["/"] = {
      status: 200,
      body: "<html><body>no root here</body></html>",
      contentType: "text/html",
    };
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors.some((error) => error.includes("GET /"))).toBe(true);
  });

  it("reports Worker responses that are not structured JSON", async () => {
    const routes = healthyRoutes();
    routes["/api/vc/gangs/"] = {
      status: 503,
      body: "<html>upstream unavailable</html>",
      contentType: "text/html",
    };
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((error) => error.includes("/api/vc/gangs/"))).toBe(true);
  });

  it("reports Worker JSON missing structured error, data, and gangs keys", async () => {
    const routes = healthyRoutes();
    routes["/api/vc/gangs/"] = {
      status: 200,
      body: JSON.stringify({ unexpected: true }),
    };
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors.some((error) => error.includes("/api/vc/gangs/"))).toBe(true);
  });

  it("reports Worker error key that is not a structured object", async () => {
    const routes = healthyRoutes();
    routes["/api/vc/gangs/"] = {
      status: 503,
      body: JSON.stringify({ error: "upstream unavailable" }),
    };
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors.some((error) => error.includes("/api/vc/gangs/"))).toBe(true);
  });

  it("reports Worker data key that is not an array", async () => {
    const routes = healthyRoutes();
    routes["/api/vc/gangs/"] = {
      status: 200,
      body: JSON.stringify({ data: { unexpected: true } }),
    };
    const errors = await smokeChecks(BASE, fakeFetch(routes));
    expect(errors.some((error) => error.includes("/api/vc/gangs/"))).toBe(true);
  });

  it("catches network errors and passes an abort signal", async () => {
    const signals: AbortSignal[] = [];
    const failingFetch = (async (
      _input: Parameters<typeof fetch>[0],
      init?: Parameters<typeof fetch>[1],
    ) => {
      if (init?.signal instanceof AbortSignal) signals.push(init.signal);
      throw new TypeError("fetch failed");
    }) as typeof fetch;

    const errors = await smokeChecks(BASE, failingFetch);
    expect(errors.length).toBe(4);
    expect(errors.every((error) => error.includes("fetch failed"))).toBe(true);
    expect(signals.length).toBe(4);
    expect(signals.every((signal) => signal instanceof AbortSignal)).toBe(true);
  });
});
