import { getCloudflareContext } from "@opennextjs/cloudflare";

export const SECTION_PHOTO_KEYS = ["beginning", "journey", "forever", "story-background", "gift", "rsvp", "wishes", "closing"] as const;
type SectionPhotoKey = (typeof SECTION_PHOTO_KEYS)[number];

const MANIFEST_KEY = "invitations/112/nabila-arbi-section-photos.json";
const PUBLIC_ORIGIN = "https://media.vistiqinvitation.com";
const folder = (version: string) => `invitations/112/section-photos-${version}`;

type MediaBucket = {
  put(key: string, value: ArrayBuffer | string, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>;
  get(key: string): Promise<{ json<T>(): Promise<T> } | null>;
};

async function mediaBucket() {
  const { env } = await getCloudflareContext({ async: true });
  const bucket = (env as unknown as { VISTIQ_MEDIA?: MediaBucket }).VISTIQ_MEDIA;
  if (!bucket) throw new Error("R2 media binding unavailable");
  return bucket;
}

export async function getNabilaArbiPhotos(): Promise<Partial<Record<SectionPhotoKey, string>> | undefined> {
  try {
    const bucket = await mediaBucket();
    const entry = await bucket.get(MANIFEST_KEY);
    if (!entry) return undefined;
    const manifest = await entry.json<{ version?: string }>();
    if (typeof manifest.version !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(manifest.version)) return undefined;
    return Object.fromEntries(SECTION_PHOTO_KEYS.map(key => [key, `${PUBLIC_ORIGIN}/${folder(manifest.version!)}/${key}.webp`]));
  } catch (error) {
    console.error("nabila-arbi-section-photos-read:", error);
    return undefined;
  }
}

export async function publishNabilaArbiPhotos(photos: Map<SectionPhotoKey, ArrayBuffer>) {
  if (photos.size !== SECTION_PHOTO_KEYS.length || SECTION_PHOTO_KEYS.some(key => !photos.has(key))) throw new Error("Incomplete section photo set");
  const bucket = await mediaBucket();
  const version = crypto.randomUUID();
  // Publish the manifest only after all eight objects are successfully written.
  await Promise.all(SECTION_PHOTO_KEYS.map(key => bucket.put(`${folder(version)}/${key}.webp`, photos.get(key)!, {
    httpMetadata: { contentType: "image/webp", cacheControl: "public, max-age=31536000, immutable" },
  })));
  await bucket.put(MANIFEST_KEY, JSON.stringify({ version }), {
    httpMetadata: { contentType: "application/json", cacheControl: "no-store" },
  });
  return version;
}
