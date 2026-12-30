import { isSameOriginRequest } from "@/lib/requestOrigin";

export const dynamic = "force-dynamic";

const PUBLIC_AUTH = new Set(["token", "user", "logout", "recover", "verify", "health", "settings", "signup", "resend", "reauthenticate", "factors"]);
const REQUEST_HEADERS = ["authorization", "content-type", "accept", "accept-profile", "content-profile", "prefer", "range", "range-unit", "x-client-info", "x-supabase-api-version"];
const RESPONSE_HEADERS = ["content-type", "content-range", "range-unit", "preference-applied", "retry-after", "www-authenticate", "x-supabase-api-version"];
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store, max-age=0", "Pragma": "no-cache" };
type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, context: Context) {
  // This is transport for the public SDK, never an administrative client.
  // Every database/auth request retains the caller's token and upstream RLS.
  if ((request.headers.has("origin") || !["GET", "HEAD"].includes(request.method)) && !isSameOriginRequest(request)) {
    return Response.json({ message: "Origin tidak diizinkan." }, { status: 403, headers: PRIVATE_HEADERS });
  }
  const { path } = await context.params;
  if (!path || path.length < 3 || path.some(segment => !/^[a-zA-Z0-9_.-]+$/.test(segment) || segment === "." || segment === "..") ||
    path[1] !== "v1" || !(path[0] === "rest" || (path[0] === "auth" && PUBLIC_AUTH.has(path[2])))) {
    return Response.json({ message: "Endpoint tidak tersedia." }, { status: 404, headers: PRIVATE_HEADERS });
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !publicKey) return Response.json({ message: "Layanan belum dikonfigurasi." }, { status: 503, headers: PRIVATE_HEADERS });

  const upstream = new URL(`/${path.map(encodeURIComponent).join("/")}`, base);
  upstream.search = new URL(request.url).search;
  const headers = new Headers({ apikey: publicKey });
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  // Deliberately do not forward website cookies, Host, or any service-role key.
  try {
    const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
    if (body && body.byteLength > 2 * 1024 * 1024) return Response.json({ message: "Permintaan terlalu besar." }, { status: 413, headers: PRIVATE_HEADERS });
    const result = await fetch(upstream, {
      method: request.method, headers, body, cache: "no-store", redirect: "manual",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]),
    });
    const responseHeaders = new Headers(PRIVATE_HEADERS);
    for (const name of RESPONSE_HEADERS) {
      const value = result.headers.get(name);
      if (value !== null) responseHeaders.set(name, value);
    }
    return new Response(result.body, { status: result.status, headers: responseHeaders });
  } catch {
    return Response.json({ code: "backend_unavailable", message: "Layanan sementara belum dapat dihubungi. Silakan coba lagi." }, { status: 503, headers: PRIVATE_HEADERS });
  }
}

export { forward as GET, forward as HEAD, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
