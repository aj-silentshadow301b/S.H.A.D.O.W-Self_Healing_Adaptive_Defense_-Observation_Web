const methods = new Map([
  ["/api/v1/health", "GET"],
  ["/api/v1/rules", "GET"],
  ["/api/v1/playbooks/clicked-suspicious-link", "GET"],
  ["/api/v1/analyze", "POST"],
  ["/api/v1/reputation", "POST"],
  ["/api/v1/report", "POST"],
]);

function error(status, detail, headers = {}) {
  return Response.json(
    { detail },
    { status, headers: { ...headers, "Cache-Control": "no-store" } },
  );
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = methods.get(pathname);
  if (!method) return error(404, "API route not found.");
  if (request.method !== method) {
    return error(405, "Method not allowed.", { Allow: method });
  }

  let origin;
  try {
    origin = new URL(env.SHADOW_API_ORIGIN);
    if (origin.protocol !== "https:" || origin.username || origin.password ||
        origin.pathname !== "/" || origin.search || origin.hash ||
        origin.origin === url.origin) {
      throw new Error("Invalid backend origin");
    }
  } catch {
    return error(503, "The analysis API has not been configured.");
  }

  const headers = new Headers();
  const contentType = request.headers.get("Content-Type");
  if (method === "POST" && contentType) headers.set("Content-Type", contentType);

  try {
    const response = await fetch(new URL(pathname, origin), {
      method,
      headers,
      body: method === "POST" ? request.body : undefined,
      duplex: "half",
      redirect: "manual",
      signal: AbortSignal.timeout(18000),
    });
    if ((response.status >= 300 && response.status < 400) || response.status >= 500) {
      return error(503, "The analysis API is temporarily unavailable. Try again shortly.");
    }
    const outputHeaders = new Headers({
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["Content-Type", "Content-Disposition", "Retry-After"]) {
      const value = response.headers.get(name);
      if (value !== null) outputHeaders.set(name, value);
    }
    return new Response(response.body, { status: response.status, headers: outputHeaders });
  } catch {
    return error(503, "The analysis API is temporarily unavailable. Try again shortly.");
  }
}
