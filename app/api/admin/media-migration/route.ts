import { NextResponse } from "next/server";
import { inventoryLegacyInvitations, legacyKey, mediaLength } from "@/lib/legacyMediaInventory";
import { isSameOriginRequest } from "@/lib/requestOrigin";
import { checkR2UploadQuota } from "@/lib/r2UploadQuota";
import { createClient } from "@/lib/supabase/server";
import { putR2Object, r2PublicUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const BATCH_SIZE = 5;

async function ownerClient() {
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return { s, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const { data: p } = await s.from("profiles").select("role").eq("id", user.id).single();
  if (p?.role !== "owner") return { s, error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { s, error: null };
}
export async function GET() {
  const { s, error } = await ownerClient();
  if (error) return error;
  try {
    const all = await inventoryLegacyInvitations(s);
    return NextResponse.json({ ok: true, total: all.length, batchSize: BATCH_SIZE });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  const { s, error } = await ownerClient();
  if (error) return error;
  try {
    const all = await inventoryLegacyInvitations(s);
    const body = await req.json().catch(() => ({}));
    const offset = Math.max(0, Math.floor(Number(body?.offset) || 0));
    const batch = all.slice(offset, offset + BATCH_SIZE);
    let copied = 0, existing = 0;
    const failed: { source: string; error: string }[] = [];
    for (const source of batch) {
      try {
        const key = legacyKey(source), dest = r2PublicUrl(key);
        const srcHead = await fetch(source, { method: "HEAD", cache: "no-store", redirect: "error" });
        const expected = mediaLength(srcHead);
        if (expected === null || expected > 20 * 1024 * 1024) throw new Error("Source size unavailable or above 20 MB; manual review required");
        const h = await fetch(dest, { method: "HEAD", cache: "no-store", redirect: "error" });
        if (h.ok) {
          if (mediaLength(h) !== expected) throw new Error("Existing destination size mismatch; no overwrite");
          existing++; continue;
        }
        if (h.status !== 404) throw new Error("Destination HTTP " + h.status);
        if (!await checkR2UploadQuota(expected)) throw new Error("R2 quota reached");
        const src = await fetch(source, { cache: "no-store", redirect: "error" });
        if (!src.ok || mediaLength(src) !== expected) throw new Error("Source changed");
        const buffer = Buffer.from(await src.arrayBuffer());
        if (buffer.length !== expected) throw new Error("Source body size mismatch");
        await putR2Object(key, buffer, src.headers.get("content-type") || "application/octet-stream");
        const check = await fetch(dest, { method: "HEAD", cache: "no-store", redirect: "error" });
        if (mediaLength(check) !== expected) throw new Error("R2 size verification failed");
        copied++;
      } catch (e) {
        failed.push({ source, error: e instanceof Error ? e.message : String(e) });
      }
    }
    const nextOffset = offset + batch.length;
    return NextResponse.json({ ok: failed.length === 0, total: all.length, processed: nextOffset, copied, existing, failed, done: nextOffset >= all.length, nextOffset });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
