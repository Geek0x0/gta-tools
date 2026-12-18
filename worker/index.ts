const UPSTREAM = "https://vice.city/api/v1/";
const PREFIX = "/api/vc/";

export const UPSTREAM_TIMEOUT_MS = 5_000;

const ALLOWED_PARAMS: Record<string, string[]> = {
  "clothing/": ["limit", "offset"],
  "gangs/": ["limit", "offset"],
  "vehicles/": ["limit", "offset"],
};
const VEHICLE_DETAIL = /^vehicles\/[a-z0-9-]{1,64}\/$/;

const VEHICLE_RATE_LIMIT = 60;
const VEHICLE_RATE_WINDOW_MS = 60_000;
const vehicleRate = new Map<string, { count: number; resetAt: number }>();

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

// The frontend only sends limit=200 and offset in steps of 200; anything else is an invalid cache key.
function validPaging(params: URLSearchParams): boolean {
  const limit = params.getAll("limit");
  const offset = params.getAll("offset");
  if (limit.length > 1 || offset.length > 1) return false;
  if (limit.length && limit[0] !== "200") return false;
  return !offset.length || (/^(0|[1-9]\d{0,4})$/.test(offset[0]) && Number(offset[0]) % 200 === 0 && Number(offset[0]) <= 20000);
}

function errorResponse(status: number, code: string, message: string, headers: Record<string, string> = {}): Response {
  return json(status, { error: { code, message } }, { "Cache-Control": "no-store", ...headers });
}

function checkVehicleRateLimit(request: Request, path: string): Response | null {
  if (!VEHICLE_DETAIL.test(path)) return null;
  const key = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  const entry = vehicleRate.get(key);
  if (!entry || now >= entry.resetAt) {
    vehicleRate.set(key, { count: 1, resetAt: now + VEHICLE_RATE_WINDOW_MS });
    return null;
  }
  if (entry.count >= VEHICLE_RATE_LIMIT) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return errorResponse(429, "rate_limited", "Too many requests", { "Retry-After": String(retryAfter) });
  }
  entry.count += 1;
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length) : null;
    const allowed = path === null ? undefined : ((Object.hasOwn(ALLOWED_PARAMS, path) ? ALLOWED_PARAMS[path] : undefined) ?? (VEHICLE_DETAIL.test(path) ? [] : undefined));
    if (!allowed) return errorResponse(404, "not_found", "Not found");
    if (request.method !== "GET") return errorResponse(405, "method_not_allowed", "Only GET is supported");
    if (!validPaging(url.searchParams) && allowed.length) return errorResponse(400, "bad_request", "Invalid limit or offset");
    if (!env.VICE_CITY_API_KEY) return errorResponse(503, "no_key", "vice.city API key is not configured");
    const limited = checkVehicleRateLimit(request, path!);
    if (limited) return limited;

    const upstream = new URL(path!, UPSTREAM);
    const names = [...new Set(url.searchParams.keys())].filter((n) => allowed.includes(n)).sort();
    for (const name of names) {
      for (const value of url.searchParams.getAll(name)) upstream.searchParams.append(name, value);
    }

    const cache = caches.default;
    const cacheKey = new Request(upstream.toString(), { method: "GET" });
    const hit = await cache.match(cacheKey);
    if (hit) {
      const headers = new Headers(hit.headers);
      headers.set("X-Content-Type-Options", "nosniff");
      return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    let res: Response;
    let text: string;
    try {
      res = await fetch(upstream.toString(), {
        headers: { Authorization: `Bearer ${env.VICE_CITY_API_KEY}`, Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) {
        return errorResponse(res.status, "upstream_error", "Upstream request failed");
      }
      const contentType = res.headers.get("Content-Type") ?? "";
      if (!contentType.toLowerCase().includes("application/json")) {
        return errorResponse(502, "invalid_upstream", "Upstream returned invalid JSON");
      }
      text = await res.text();
    } catch {
      return errorResponse(
        controller.signal.aborted ? 504 : 502,
        controller.signal.aborted ? "upstream_timeout" : "upstream_error",
        controller.signal.aborted ? "Upstream request timed out" : "Upstream request failed",
      );
    } finally {
      clearTimeout(timeout);
    }
    if (!text.trim()) {
      return errorResponse(502, "invalid_upstream", "Upstream returned invalid JSON");
    }
    try {
      JSON.parse(text);
    } catch {
      return errorResponse(502, "invalid_upstream", "Upstream returned invalid JSON");
    }
    const response = new Response(text, {
      status: res.status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
    ctx.waitUntil(
      cache.put(cacheKey, response.clone()).catch((error) => {
        console.error("cache put failed", error);
      }),
    );
    return response;
  },
} satisfies ExportedHandler<Env>;
