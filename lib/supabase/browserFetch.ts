// Keep the original Supabase URL in the SDK so existing session cookie names
// and server-side session refresh stay compatible. Only transport is changed.
export const browserBackendFetch: typeof fetch = (input, init) => {
  const configured = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!configured || typeof window === "undefined") return fetch(input, init);

  const source = new URL(input instanceof Request ? input.url : String(input));
  const upstream = new URL(configured);
  if (source.origin !== upstream.origin || !/^\/(auth|rest)\/v1\//.test(source.pathname)) {
    return fetch(input, init);
  }

  const target = new URL(`/api/backend${source.pathname}${source.search}`, window.location.origin);
  return fetch(input instanceof Request ? new Request(target, input) : target, init);
};
