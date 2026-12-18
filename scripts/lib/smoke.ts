const REQUEST_TIMEOUT_MS = 10_000;

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}${path}`;
}

async function runCheck(
  baseUrl: string,
  path: string,
  fetchImpl: typeof fetch,
  errors: string[],
  verify: (response: Response, fail: (detail: string) => void) => Promise<void>,
): Promise<void> {
  const url = joinUrl(baseUrl, path);
  const fail = (detail: string) => errors.push(`GET ${path}: ${detail}`);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    fail(`request failed (${message})`);
    return;
  }

  try {
    await verify(response, fail);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    fail(`check failed (${message})`);
  }
}

export async function smokeChecks(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  const errors: string[] = [];

  await runCheck(baseUrl, "/", fetchImpl, errors, async (response, fail) => {
    if (response.status !== 200) {
      fail(`expected status 200, got ${response.status}`);
      return;
    }
    const html = await response.text();
    if (!html.includes('id="root"')) {
      fail('HTML missing id="root"');
    }
  });

  await runCheck(
    baseUrl,
    "/data/places.json",
    fetchImpl,
    errors,
    async (response, fail) => {
      if (response.status !== 200) {
        fail(`expected status 200, got ${response.status}`);
        return;
      }
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        fail("response is not valid JSON");
        return;
      }
      const points =
        typeof body === "object" && body !== null
          ? (body as { points?: unknown }).points
          : undefined;
      if (!Array.isArray(points) || points.length === 0) {
        fail("points must be a non-empty array");
      }
    },
  );

  await runCheck(
    baseUrl,
    "/favicon.svg",
    fetchImpl,
    errors,
    async (response, fail) => {
      if (response.status !== 200) {
        fail(`expected status 200, got ${response.status}`);
      }
    },
  );

  await runCheck(
    baseUrl,
    "/api/vc/gangs/",
    fetchImpl,
    errors,
    async (response, fail) => {
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        fail("response is not valid JSON");
        return;
      }
      const structured =
        typeof body === "object" &&
        body !== null &&
        !Array.isArray(body) &&
        ("error" in body || "gangs" in body);
      if (!structured) {
        fail("expected JSON object with error or gangs key");
      }
    },
  );

  return errors;
}
