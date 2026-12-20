import "server-only";
import type { createClient } from "@/lib/supabase/server";

const PREFIX = "/storage/v1/object/public/";
const PAGE_SIZE = 200;
const PROJECT_ORIGIN = "https://tvjifuzhakaymzottdyf.supabase.co";

export function collectLegacySources(value: unknown, out = new Set<string>()) {
  if (typeof value === "string") {
    try {
      const url = new URL(value);
      if (url.origin === PROJECT_ORIGIN && !url.username && !url.password &&
          url.pathname.startsWith(PREFIX) && url.pathname.slice(PREFIX.length).includes("/")) {
        url.search = "";
        url.hash = "";
        out.add(url.href);
      }
    } catch { /* Not a URL. */ }
  } else if (Array.isArray(value)) {
    for (const item of value) collectLegacySources(item, out);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectLegacySources(item, out);
  }
  return out;
}

export function legacyKey(source: string) {
  const url = new URL(source);
  if (!collectLegacySources(source).size) throw new Error("Invalid legacy media source");
  return "legacy/" + decodeURIComponent(url.pathname.slice(PREFIX.length));
}

export async function inventoryLegacyInvitations(s: Awaited<ReturnType<typeof createClient>>) {
  const all = new Set<string>();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await s.from("invitations").select("*").order("id").range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Invitation inventory unavailable");
    collectLegacySources(data, all);
    if (data.length < PAGE_SIZE) break;
  }
  return [...all].sort();
}

export function mediaLength(response: Response) {
  const raw = response.headers.get("content-length");
  if (!response.ok || raw === null || !/^\d+$/.test(raw)) return null;
  const size = Number(raw);
  return Number.isSafeInteger(size) && size > 0 ? size : null;
}
