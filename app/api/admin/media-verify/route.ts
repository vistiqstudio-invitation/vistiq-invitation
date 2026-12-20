import { NextResponse } from "next/server";
import { inventoryLegacyInvitations, legacyKey, mediaLength } from "@/lib/legacyMediaInventory";
import { isSameOriginRequest } from "@/lib/requestOrigin";
import { createClient } from "@/lib/supabase/server";
import { r2PublicUrl } from "@/lib/r2";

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
    return NextResponse.json({ ok: true, total: all.length, batchSize: BATCH_SIZE, source: "all-invitations-live" });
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
    let verified = 0;
    const failed: { source: string; destination: string; status?: number; error?: string }[] = [];

    await Promise.all(batch.map(async (source) => {
      const destination = r2PublicUrl(legacyKey(source));
      try {
        const [src, response] = await Promise.all([
          fetch(source, { method: "HEAD", cache: "no-store", redirect: "error" }),
          fetch(destination, { method: "HEAD", cache: "no-store", redirect: "error" }),
        ]);
        const expected = mediaLength(src);
        if (expected !== null && mediaLength(response) === expected) { verified++; return; }
        failed.push({ source, destination, status: response.status, error: "Source/destination size not verified" });
      } catch (e) {
        failed.push({ source, destination, error: e instanceof Error ? e.message : String(e) });
      }
    }));

    const nextOffset = offset + batch.length;
    return NextResponse.json({
      ok: failed.length === 0,
      total: all.length,
      processed: nextOffset,
      verified,
      missingOrFailed: failed.length,
      failed,
      done: nextOffset >= all.length,
      nextOffset,
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
