import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker, { UPSTREAM_TIMEOUT_MS } from "./index";

const KEY = "secret-key";
const UPSTREAM = "https://vice.city/api/v1/clothing/?limit=200&offset=0";

let store: Map<string, Response>;
let fetchMock: ReturnType<typeof vi.fn>;
let waitUntil: ReturnType<typeof vi.fn>;
let putMock: ReturnType<typeof vi.fn>;

function call(path: string, init: RequestInit = {}, key: string | null = KEY) {
  const ctx = { waitUntil } as unknown as ExecutionContext;
  const env = { VICE_CITY_API_KEY: key ?? undefined } as unknown as Env;
  return worker.fetch(new Request(`https://app.test${path}`, init) as never, env, ctx);
}

beforeEach(() => {
  store = new Map();
  fetchMock = vi.fn(async () => new Response('{"data":[]}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  }));
  waitUntil = vi.fn();
  putMock = vi.fn(async (req: Request, res: Response) => {
    store.set(req.url, res);
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("caches", {
    default: {
      match: async (req: Request) => store.get(req.url)?.clone(),
      put: putMock,
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("vice.city proxy", () => {
  it("returns 503 no_key without calling upstream", async () => {
    const res = await call("/api/vc/clothing/?limit=200&offset=0", {}, null);
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect((await res.json()) as unknown).toMatchObject({ error: { code: "no_key" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects non-GET with structured 405", async () => {
    const res = await call("/api/vc/clothing/", { method: "POST" });
    expect(res.status).toBe(405);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect((await res.json()) as unknown).toEqual({
      error: { code: "method_not_allowed", message: "Only GET is supported" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it("returns 404 for unlisted paths", async () => {
    expect((await call("/api/vc/weapons/")).status).toBe(404);
    expect((await call("/api/other")).status).toBe(404);
  });

  it("returns 404 for prototype-chain paths, with or without params", async () => {
    for (const name of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      expect((await call(`/api/vc/${name}`)).status).toBe(404);
      expect((await call(`/api/vc/${name}?limit=1`)).status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts only canonical limit=200 and offsets that are multiples of 200 up to 20000", async () => {
    for (const q of ["limit=200", "offset=0", "offset=200", "offset=20000", "limit=200&offset=400"]) {
      expect((await call(`/api/vc/gangs/?${q}`)).status).toBe(200);
    }
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("rejects invalid limit/offset with 400 and no upstream fetch", async () => {
    const bad = [
      "limit=1", "limit=", "limit=0200", "limit=2e2", "limit=200.0", "limit=-200", "limit=200&limit=200",
      "offset=", "offset=0200", "offset=2e2", "offset=-200", "offset=200.0", "offset=100", "offset=20200",
      "offset=0&offset=200",
    ];
    for (const q of bad) {
      const res = await call(`/api/vc/clothing/?${q}`);
      expect(res.status, q).toBe(400);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect((await res.json()) as unknown).toMatchObject({ error: { code: "bad_request" } });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("drops former clothing filters and caps the vehicle slug at 64 chars", async () => {
    await call("/api/vc/clothing/?q=x&category=y&character=z&sort=w&limit=200");
    expect(fetchMock.mock.calls[0][0]).toBe("https://vice.city/api/v1/clothing/?limit=200");
    fetchMock.mockClear();
    expect((await call(`/api/vc/vehicles/${"a".repeat(64)}/`)).status).toBe(200);
    expect((await call(`/api/vc/vehicles/${"a".repeat(65)}/`)).status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("allows the vehicle list and detail routes", async () => {
    await call("/api/vc/vehicles/?limit=200&offset=0&foo=1");
    expect(fetchMock.mock.calls[0][0]).toBe("https://vice.city/api/v1/vehicles/?limit=200&offset=0");
    fetchMock.mockClear();
    const res = await call("/api/vc/vehicles/dundreary-arcturus-1993/?limit=5");
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe("https://vice.city/api/v1/vehicles/dundreary-arcturus-1993/");
  });

  it("rejects bad vehicle slugs and extra segments", async () => {
    expect((await call("/api/vc/vehicles/Bad_Slug/")).status).toBe(404);
    expect((await call("/api/vc/vehicles/a/b/")).status).toBe(404);
    expect((await call("/api/vc/vehicles/a")).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards only allowlisted params, sorted, with the bearer token", async () => {
    const res = await call("/api/vc/clothing/?offset=0&foo=1&limit=200");
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(UPSTREAM);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
  });

  it("caches 2xx responses for a day", async () => {
    const res = await call("/api/vc/clothing/?limit=200&offset=0");
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=86400");
    expect(res.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
    expect(waitUntil).toHaveBeenCalledTimes(1);
    await waitUntil.mock.calls[0][0];
    expect(store.has(UPSTREAM)).toBe(true);
    expect(await res.text()).toBe('{"data":[]}');
  });

  it("returns the response even when the cache write fails", async () => {
    const error = new Error("cache full");
    putMock.mockRejectedValueOnce(error);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await call("/api/vc/clothing/?limit=200&offset=0");
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('{"data":[]}');
      expect(waitUntil).toHaveBeenCalledTimes(1);
      await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
      expect(errorSpy).toHaveBeenCalledWith("cache put failed", error);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("times out upstream body reads with 504 and no cache write", async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockImplementationOnce(async (_url: string, init: RequestInit) => {
        const signal = init.signal!;
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "Content-Type": "application/json" }),
          text: () => new Promise<string>((_resolve, reject) => {
            const abort = () => reject(new DOMException("Aborted", "AbortError"));
            if (signal.aborted) abort();
            else signal.addEventListener("abort", abort);
          }),
        } as unknown as Response;
      });
      const promise = call("/api/vc/clothing/?limit=200&offset=0");
      await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
      const res = await promise;
      expect(res.status).toBe(504);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect((await res.json()) as unknown).toEqual({
        error: { code: "upstream_timeout", message: "Upstream request timed out" },
      });
      expect(waitUntil).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("serves cache hits without calling upstream", async () => {
    store.set(UPSTREAM, new Response("cached"));
    const res = await call("/api/vc/clothing/?limit=200&offset=0");
    expect(await res.text()).toBe("cached");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("times out upstream requests with 504 and no cache write", async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      }));
      const promise = call("/api/vc/clothing/?limit=200&offset=0");
      await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
      const res = await promise;
      expect(res.status).toBe(504);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect((await res.json()) as unknown).toEqual({
        error: { code: "upstream_timeout", message: "Upstream request timed out" },
      });
      expect(waitUntil).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns 502 upstream_error when fetch rejects", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("network"));
    const res = await call("/api/vc/clothing/?limit=200&offset=0");
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect((await res.json()) as unknown).toEqual({
      error: { code: "upstream_error", message: "Upstream request failed" },
    });
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it("returns 502 invalid_upstream for invalid upstream payloads", async () => {
    const cases: Array<[string, Response]> = [
      ["wrong content type", new Response('{"data":[]}', { status: 200, headers: { "Content-Type": "text/html" } })],
      ["missing content type", new Response('{"data":[]}', { status: 200 })],
      ["empty body", new Response("", { status: 200, headers: { "Content-Type": "application/json" } })],
      ["invalid JSON", new Response("{bad", { status: 200, headers: { "Content-Type": "application/json" } })],
    ];
    for (const [label, upstream] of cases) {
      fetchMock.mockResolvedValueOnce(upstream);
      const res = await call("/api/vc/clothing/?limit=200&offset=0");
      expect(res.status, label).toBe(502);
      expect(res.headers.get("Cache-Control"), label).toBe("no-store");
      expect((await res.json()) as unknown, label).toEqual({
        error: { code: "invalid_upstream", message: "Upstream returned invalid JSON" },
      });
      expect(waitUntil, label).not.toHaveBeenCalled();
    }
  });

  it("adds nosniff to success, error, rate-limit, and cache-hit responses", async () => {
    const headers = { "CF-Connecting-IP": "198.51.100.7" };
    const ok = await call("/api/vc/clothing/?limit=200&offset=0", { headers });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const hit = await call("/api/vc/clothing/?limit=200&offset=0", { headers });
    expect(hit.status).toBe(200);
    expect(await hit.text()).toBe('{"data":[]}');
    expect(hit.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const err = await call("/api/vc/clothing/", { method: "POST", headers });
    expect(err.status).toBe(405);
    expect(err.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const limitHeaders = { "CF-Connecting-IP": "198.51.100.8" };
    for (let i = 0; i < 60; i++) {
      expect((await call("/api/vc/vehicles/nosniff-slug/", { headers: limitHeaders })).status).toBe(200);
    }
    const limited = await call("/api/vc/vehicles/nosniff-slug/", { headers: limitHeaders });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("rate limits vehicle detail requests per IP and resets after the window", async () => {
    vi.useFakeTimers();
    try {
      const headers = { "CF-Connecting-IP": "203.0.113.10" };
      const path = "/api/vc/vehicles/dundreary-arcturus-1993/";
      for (let i = 0; i < 60; i++) {
        expect((await call(path, { headers })).status, `request ${i + 1}`).toBe(200);
      }
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const limited = await call(path, { headers });
      expect(limited.status).toBe(429);
      expect(limited.headers.get("Cache-Control")).toBe("no-store");
      expect(limited.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
      expect((await limited.json()) as unknown).toEqual({
        error: { code: "rate_limited", message: "Too many requests" },
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(60_000);
      expect((await call(path, { headers })).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("allows a different IP after one IP is rate limited", async () => {
    const blocked = { "CF-Connecting-IP": "203.0.113.20" };
    const other = { "CF-Connecting-IP": "203.0.113.21" };
    const path = "/api/vc/vehicles/dundreary-arcturus-1993/";
    for (let i = 0; i < 60; i++) {
      expect((await call(path, { headers: blocked })).status).toBe(200);
    }
    expect((await call(path, { headers: blocked })).status).toBe(429);
    expect((await call(path, { headers: other })).status).toBe(200);
  });

  it("adds nosniff to legacy cache entries that lack the header", async () => {
    store.set(
      UPSTREAM,
      new Response('{"data":[1]}', {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" },
      }),
    );
    const res = await call("/api/vc/clothing/?limit=200&offset=0", { headers: { "CF-Connecting-IP": "198.51.100.9" } });
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Content-Type")).toBe("application/json");
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=86400");
    expect(await res.text()).toBe('{"data":[1]}');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns structured 429 upstream errors without passing the upstream body through or caching", async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"error":"slow down"}', { status: 429 }));
    const res = await call("/api/vc/gangs/?limit=200");
    expect(res.status).toBe(429);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect((await res.json()) as unknown).toEqual({
      error: { code: "upstream_error", message: "Upstream request failed" },
    });
    expect(waitUntil).not.toHaveBeenCalled();
    expect(store.has("https://vice.city/api/v1/gangs/?limit=200")).toBe(false);
  });
});
