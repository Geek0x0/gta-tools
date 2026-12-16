const UPSTREAM = "https://vice.city/api/v1/";
const PREFIX = "/api/vc/";

const ALLOWED_PARAMS: Record<string, string[]> = {
  "clothing/": ["q", "category", "character", "sort", "limit", "offset"],
  "gangs/": ["limit", "offset"],
  "vehicles/": ["limit", "offset"],
};
const VEHICLE_DETAIL = /^vehicles\/[a-z0-9-]+\/$/;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function errorResponse(status: number, code: string, message: string): Response {
  return json(status, { error: { code, message } }, { "Cache-Control": "no-store" });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length) : null;
    const allowed = path === null ? undefined : (ALLOWED_PARAMS[path] ?? (VEHICLE_DETAIL.test(path) ? [] : undefined));
    if (!allowed) return errorResponse(404, "not_found", "Not found");
    if (request.method !== "GET") return errorResponse(405, "method_not_allowed", "Only GET is supported");
    if (!env.VICE_CITY_API_KEY) return errorResponse(503, "no_key", "vice.city API key is not configured");

    const upstream = new URL(path!, UPSTREAM);
    const names = [...new Set(url.searchParams.keys())].filter((n) => allowed.includes(n)).sort();
    for (const name of names) {
      for (const value of url.searchParams.getAll(name)) upstream.searchParams.append(name, value);
    }

    const cache = caches.default;
    const cacheKey = new Request(upstream.toString(), { method: "GET" });
    const hit = await cache.match(cacheKey);
    if (hit) return hit;

    const res = await fetch(upstream.toString(), {
      headers: { Authorization: `Bearer ${env.VICE_CITY_API_KEY}`, Accept: "application/json" },
    });
    if (!res.ok) {
      return new Response(res.body, {
        status: res.status,
        headers: {
          "Content-Type": res.headers.get("Content-Type") ?? "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
    const response = new Response(res.body, {
      status: res.status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  },
} satisfies ExportedHandler<Env>;
