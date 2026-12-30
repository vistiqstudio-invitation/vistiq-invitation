import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isSameOriginRequest } from "@/lib/requestOrigin";
import { createClient } from "@/lib/supabase/server";
import { SECTION_PHOTO_KEYS, publishNabilaArbiPhotos } from "@/lib/nabilaArbiMedia";

const MAX_FILE = 2 * 1024 * 1024;
const MAX_TOTAL = 8 * 1024 * 1024;
type Key = (typeof SECTION_PHOTO_KEYS)[number];

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Silakan masuk sebagai owner." }, { status: 401 });
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "owner") return NextResponse.json({ error: "Khusus owner." }, { status: 403 });
    const { data: invitation } = await supabase.from("invitations").select("id,slug").eq("id", 112).maybeSingle();
    if (invitation?.slug !== "nabilah-dan-arbi") return NextResponse.json({ error: "Undangan target tidak cocok." }, { status: 409 });
    const form = await request.formData();
    const files = form.getAll("photos");
    if (files.length !== SECTION_PHOTO_KEYS.length) return NextResponse.json({ error: "Pilih tepat 8 foto." }, { status: 400 });
    const photos = new Map<Key, ArrayBuffer>();
    let total = 0;
    for (const file of files) {
      if (!(file instanceof File) || !file.size || file.size > MAX_FILE || file.type !== "image/webp") {
        return NextResponse.json({ error: "Setiap file harus WebP, maksimum 2 MB." }, { status: 400 });
      }
      const key = SECTION_PHOTO_KEYS.find(candidate => file.name === `${candidate}.webp`);
      if (!key || photos.has(key)) return NextResponse.json({ error: "Nama file tidak cocok atau duplikat." }, { status: 400 });
      total += file.size;
      if (total > MAX_TOTAL) return NextResponse.json({ error: "Total file maksimal 8 MB." }, { status: 413 });
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      if (bytes.length < 12 || String.fromCharCode(...bytes.slice(0, 4)) !== "RIFF" || String.fromCharCode(...bytes.slice(8, 12)) !== "WEBP") {
        return NextResponse.json({ error: "File bukan gambar WebP yang valid." }, { status: 400 });
      }
      photos.set(key, buffer);
    }
    const version = await publishNabilaArbiPhotos(photos);
    revalidatePath("/nabilah-dan-arbi");
    return NextResponse.json({ uploaded: photos.size, version });
  } catch (error) {
    console.error("nabila-arbi-section-photos-upload:", error);
    return NextResponse.json({ error: "Foto belum berhasil dipublikasikan ke R2. Coba lagi." }, { status: 500 });
  }
}
