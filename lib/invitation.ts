import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  Brand,
  EventItem,
  GiftAccount,
  InvitationData,
  OpeningText,
  StoryItem,
} from "@/types/invitation";
import type { AqiqahInvitationData } from "@/types/aqiqah";
import type { KhitanInvitationData } from "@/types/khitan";
import type { BirthdayInvitationData } from "@/types/birthday";
import publicInvitationFallback from "@/data/public-invitations-fallback.json";

function resolveBrand(raw: Record<string, any>): Brand {
  const reseller = raw.clients?.resellers;
  if (!reseller || !reseller.brand_name || reseller.status !== "active") return null;

  if (reseller.package === "reseller") {
    return {
      name: reseller.brand_name,
      logoUrl: reseller.logo_url || null,
      color: reseller.brand_color || null,
    };
  }

  if (reseller.package !== "reseller_brand" || !reseller.brand_active) return null;

  // Existing Mitra Brand accounts retain lifetime branding.
  return {
    name: reseller.brand_name,
    logoUrl: reseller.logo_url || null,
    color: reseller.brand_color || null,
  };
}

function resolveOpening(raw: Record<string, any>): OpeningText {
  return {
    greeting: raw.opening_greeting || null,
    title: raw.opening_title || null,
    description: raw.opening_description || null,
    quote: raw.opening_quote || null,
    quoteSource: raw.opening_quote_source || null,
  };
}

// The invitations table accumulated a few duplicate/renamed columns across
// earlier iterations (e.g. gallery1 vs gallery_1, video_url vs youtube_url).
// This normalizer is the single place that resolves those and hands every
// theme a clean, consistent shape - themes never read raw Supabase columns.
function firstNonEmpty(...values: Array<string | null | undefined>) {
  for (const value of values) {
    if (value && value.trim().length > 0) return value;
  }
  return null;
}

function formatDate(value: string | null) {
  if (!value) return "";

  // Already human-written (e.g. "Minggu, 20 September 2026") - leave as is.
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function toRawDate(value: string | null, time: string) {
  if (!value) return null;

  const isoMatch = value.match(/^\d{4}-\d{2}-\d{2}/);
  if (!isoMatch) return null;

  const timeMatch = time.match(/(\d{1,2})[.:](\d{2})/);
  const [hours, minutes] = timeMatch
    ? [timeMatch[1].padStart(2, "0"), timeMatch[2]]
    : ["00", "00"];

  return `${isoMatch[0]}T${hours}:${minutes}:00`;
}

function normalizeInvitation(raw: Record<string, any>): InvitationData {
  const story: StoryItem[] = [1, 2, 3, 4, 5]
    .map((n) => ({
      year: raw[`story_${n}_year`] || "",
      title: raw[`story_${n}_title`] || "",
      description: raw[`story_${n}_desc`],
    }))
    .filter((item): item is StoryItem => Boolean(item.description && (raw.slug === "hana-dan-galuh" || item.title)));

  const storyPhotos = [1, 2, 3, 4, 5].map((n) =>
    firstNonEmpty(raw[`story_${n}_photo`])
  );

  const events: EventItem[] = [];

  const akadDate = firstNonEmpty(raw.akad_date, raw.event_date);
  if (akadDate || raw.akad_location || raw.akad_time) {
    events.push({
      name: "Akad Nikah",
      date: formatDate(akadDate),
      rawDate: toRawDate(akadDate, raw.akad_time || ""),
      time: raw.akad_time || "",
      location: raw.akad_location || "",
    });
  }

  const receptionDate = firstNonEmpty(
    raw.resepsi_date,
    raw.reception_date,
    raw.event_date
  );
  if (receptionDate || raw.reception_location || raw.reception_time) {
    events.push({
      name: "Resepsi",
      date: formatDate(receptionDate),
      rawDate: toRawDate(receptionDate, raw.reception_time || ""),
      time: raw.reception_time || "",
      location: firstNonEmpty(raw.reception_location, raw.resepsi_location) || "",
    });
  }

  const gallery = Array.from(new Set([
    raw.gallery_1,
    raw.gallery_2,
    raw.gallery_3,
    raw.gallery_4,
    raw.gallery1,
    raw.gallery2,
    raw.gallery3,
    raw.gallery4,
    raw.gallery5,
    raw.gallery6,
    ...(Array.isArray(raw.gallery_photos) ? raw.gallery_photos : []),
  ].filter((url): url is string => Boolean(url))));

  // The gift_*/bank_*/account_* columns predate per-person accounts and
  // aren't tied to either side - treat them as the groom's account unless
  // he already has a dedicated one.
  const groomBankName = firstNonEmpty(
    raw.groom_bank_name,
    raw.gift_bank_name,
    raw.bank_name
  );
  const groomAccountNumber = firstNonEmpty(
    raw.groom_bank_account,
    raw.gift_account_number,
    raw.bank_account,
    raw.account_number
  );
  const groomAccountName = firstNonEmpty(
    raw.groom_bank_holder,
    raw.gift_account_name,
    raw.bank_holder,
    raw.account_name
  );

  const brideBankName = firstNonEmpty(raw.bride_bank_name);
  const brideAccountNumber = firstNonEmpty(raw.bride_bank_account);
  const brideAccountName = firstNonEmpty(raw.bride_bank_holder);

  const gifts: GiftAccount[] = [];

  if (groomBankName || groomAccountNumber) {
    gifts.push({
      owner: "Mempelai Pria",
      bankName: groomBankName,
      accountNumber: groomAccountNumber,
      accountName: groomAccountName,
    });
  }

  if (brideBankName || brideAccountNumber) {
    gifts.push({
      owner: "Mempelai Wanita",
      bankName: brideBankName,
      accountNumber: brideAccountNumber,
      accountName: brideAccountName,
    });
  }

  if (raw.slug === "hana-dan-galuh" && raw.gift_account_number && !gifts.some(gift => gift.accountNumber === raw.gift_account_number)) {
    gifts.push({ owner: "Mempelai Pria", bankName: raw.gift_bank_name, accountNumber: raw.gift_account_number, accountName: raw.gift_account_name });
  }

  return {
    id: raw.id,
    slug: raw.slug,
    theme: raw.theme || "luxury-gold",
    status: raw.status || (raw.is_active ? "active" : "draft"),
    category: "wedding",

    brideFirst: raw.slug === "nabilah-dan-arbi",
    // Reuse the existing physical-gift address storage for this wedding.
    // Keep other wedding invitations unchanged.
    giftShippingAddress: raw.slug === "nabilah-dan-arbi"
      ? firstNonEmpty(raw.birthday_gift_address)
      : null,

    brand: resolveBrand(raw),
    contactWhatsapp: firstNonEmpty(raw.gift_whatsapp, raw.clients?.whatsapp),

    coverImage: firstNonEmpty(raw.cover_image, raw.cover_photo),
    backgroundPhoto: firstNonEmpty(raw.background_photo),
    musicUrl: raw.music_url || null,
    videoUrl: firstNonEmpty(raw.video_url, raw.youtube_url),
    liveStreamingUrl: firstNonEmpty(
      raw.live_streaming_url,
      raw.livestream_url,
      raw.streaming_url,
      raw.instagram_live_url,
      raw.tiktok_live_url,
      raw.youtube_live_url
    ),

    mapsUrl: firstNonEmpty(raw.maps_url, raw.location, raw.map_link),
    mapsEmbedUrl: firstNonEmpty(raw.maps_embed, raw.map_embed),

    opening: resolveOpening(raw),
    closingGreeting: firstNonEmpty(raw.closing_greeting),

    groom: {
      name: raw.groom_name || "",
      nickname: firstNonEmpty(raw.groom_nickname),
      parents: firstNonEmpty(
        raw.groom_parent,
        raw.groom_father && raw.groom_mother
          ? `${raw.groom_father} & ${raw.groom_mother}`
          : null
      ),
      photo: raw.groom_photo || null,
      instagram: raw.groom_instagram || null,
    },

    bride: {
      name: raw.bride_name || "",
      nickname: firstNonEmpty(raw.bride_nickname),
      parents: firstNonEmpty(
        raw.bride_parent,
        raw.bride_father && raw.bride_mother
          ? `${raw.bride_father} & ${raw.bride_mother}`
          : null
      ),
      photo: raw.bride_photo || null,
      instagram: raw.bride_instagram || null,
    },

    story,
    storyPhotos,
    events,
    coverEvent: events.find((event) => event.name === "Resepsi") || events[0] || null,
    gallery,
    galleryLayout: ["portrait", "landscape", "square"].includes(raw.gallery_layout)
      ? raw.gallery_layout
      : "auto",
    galleryPositions:
      raw.gallery_positions && typeof raw.gallery_positions === "object" && !Array.isArray(raw.gallery_positions)
        ? raw.gallery_positions
        : {},

    gifts,
  };
}

function normalizeAqiqahInvitation(raw: Record<string, any>): AqiqahInvitationData {
  const event: AqiqahInvitationData["event"] =
    raw.aqiqah_date || raw.aqiqah_location || raw.aqiqah_time
      ? {
          date: formatDate(raw.aqiqah_date),
          rawDate: toRawDate(raw.aqiqah_date, raw.aqiqah_time || ""),
          time: raw.aqiqah_time || "",
          location: raw.aqiqah_location || "",
        }
      : null;

  const gallery = [
    raw.gallery_1,
    raw.gallery_2,
    raw.gallery_3,
    raw.gallery_4,
    raw.gallery1,
    raw.gallery2,
    raw.gallery3,
    raw.gallery4,
    raw.gallery5,
    raw.gallery6,
    ...(Array.isArray(raw.gallery_photos) ? raw.gallery_photos : []),
  ].filter((url): url is string => Boolean(url));

  const giftBankName = firstNonEmpty(raw.gift_bank_name, raw.bank_name);
  const giftAccountNumber = firstNonEmpty(raw.gift_account_number, raw.bank_account);
  const giftAccountName = firstNonEmpty(raw.gift_account_name, raw.bank_holder);

  const gifts: GiftAccount[] = [];
  if (giftBankName || giftAccountNumber) {
    gifts.push({
      owner: "Orang Tua Bayi",
      bankName: giftBankName,
      accountNumber: giftAccountNumber,
      accountName: giftAccountName,
    });
  }

  return {
    id: raw.id,
    slug: raw.slug,
    theme: raw.theme || "akikah-langit",
    status: raw.status || (raw.is_active ? "active" : "draft"),
    category: "aqiqah",

    brand: resolveBrand(raw),

    coverImage: firstNonEmpty(raw.cover_image, raw.cover_photo),
    musicUrl: raw.music_url || null,
    videoUrl: firstNonEmpty(raw.video_url, raw.youtube_url),

    mapsUrl: firstNonEmpty(raw.maps_url, raw.location, raw.map_link),
    mapsEmbedUrl: firstNonEmpty(raw.maps_embed, raw.map_embed),

    opening: resolveOpening(raw),
    closingGreeting: firstNonEmpty(raw.closing_greeting),

    baby: {
      name: raw.baby_name || "",
      gender: raw.baby_gender === "L" || raw.baby_gender === "P" ? raw.baby_gender : null,
      photo: firstNonEmpty(raw.cover_image, raw.cover_photo),
      birthDate: raw.birth_date ? formatDate(raw.birth_date) : null,
      birthPlace: raw.birth_place || null,
    },

    parents: {
      father: raw.father_name || "",
      mother: raw.mother_name || "",
    },

    event,

    gallery,

    gifts,
  };
}

function normalizeKhitanInvitation(raw: Record<string, any>): KhitanInvitationData {
  const event: KhitanInvitationData["event"] =
    raw.aqiqah_date || raw.aqiqah_location || raw.aqiqah_time
      ? {
          date: formatDate(raw.aqiqah_date),
          rawDate: toRawDate(raw.aqiqah_date, raw.aqiqah_time || ""),
          time: raw.aqiqah_time || "",
          location: raw.aqiqah_location || "",
        }
      : null;

  const gallery = [
    raw.gallery_1,
    raw.gallery_2,
    raw.gallery_3,
    raw.gallery_4,
    raw.gallery1,
    raw.gallery2,
    raw.gallery3,
    raw.gallery4,
    raw.gallery5,
    raw.gallery6,
    ...(Array.isArray(raw.gallery_photos) ? raw.gallery_photos : []),
  ].filter((url): url is string => Boolean(url));

  const giftBankName = firstNonEmpty(raw.gift_bank_name, raw.bank_name);
  const giftAccountNumber = firstNonEmpty(raw.gift_account_number, raw.bank_account);
  const giftAccountName = firstNonEmpty(raw.gift_account_name, raw.bank_holder);

  const gifts: GiftAccount[] = [];
  if (giftBankName || giftAccountNumber) {
    gifts.push({
      owner: "Orang Tua",
      bankName: giftBankName,
      accountNumber: giftAccountNumber,
      accountName: giftAccountName,
    });
  }

  return {
    id: raw.id,
    slug: raw.slug,
    theme: raw.theme || "khitan-warna",
    status: raw.status || (raw.is_active ? "active" : "draft"),
    category: "khitan",

    brand: resolveBrand(raw),

    coverImage: firstNonEmpty(raw.cover_image, raw.cover_photo),
    musicUrl: raw.music_url || null,
    videoUrl: firstNonEmpty(raw.video_url, raw.youtube_url),

    mapsUrl: firstNonEmpty(raw.maps_url, raw.location, raw.map_link),
    mapsEmbedUrl: firstNonEmpty(raw.maps_embed, raw.map_embed),

    opening: resolveOpening(raw),
    closingGreeting: firstNonEmpty(raw.closing_greeting),

    child: {
      name: raw.baby_name || "",
      nickname: firstNonEmpty(raw.child_nickname),
      photo: firstNonEmpty(raw.cover_image, raw.cover_photo),
      birthDate: raw.birth_date ? formatDate(raw.birth_date) : null,
      birthPlace: raw.birth_place || null,
    },

    parents: {
      father: raw.father_name || "",
      mother: raw.mother_name || "",
    },

    event,

    gallery,

    gifts,
  };
}

function normalizeBirthdayInvitation(raw: Record<string, any>, live: boolean): BirthdayInvitationData {
  const event: BirthdayInvitationData["event"] =
    raw.aqiqah_date || raw.aqiqah_location || raw.aqiqah_time
      ? {
          date: formatDate(raw.aqiqah_date),
          rawDate: toRawDate(raw.aqiqah_date, raw.aqiqah_time || ""),
          time: raw.aqiqah_time || "",
          location: raw.aqiqah_location || "",
        }
      : null;

  const gallery = [
    raw.gallery_1,
    raw.gallery_2,
    raw.gallery_3,
    raw.gallery_4,
    raw.gallery1,
    raw.gallery2,
    raw.gallery3,
    raw.gallery4,
    raw.gallery5,
    raw.gallery6,
    ...(Array.isArray(raw.gallery_photos) ? raw.gallery_photos : []),
  ].filter((url): url is string => Boolean(url));

  const gifts: GiftAccount[] = [];
  const bankName = firstNonEmpty(raw.gift_bank_name, raw.bank_name);
  const accountNumber = firstNonEmpty(raw.gift_account_number, raw.bank_account);
  if (bankName || accountNumber) {
    gifts.push({
      owner: "Orang Tua",
      bankName,
      accountNumber,
      accountName: firstNonEmpty(raw.gift_account_name, raw.bank_holder),
    });
  }

  const parsedAge = Number(firstNonEmpty(raw.child_age, raw.birthday_age, raw.age));
  const safari = raw.theme === "little-safari-party";
  const astronaut = raw.theme === "little-astronaut-party";
  const butterfly = raw.theme === "pink-butterfly-bow-party";
  const dino = raw.theme === "dino-adventure-party";
  const melon = raw.theme === "rainbow-melon-party";
  const birthDay = typeof raw.birth_date === "string" ? raw.birth_date.slice(0, 10) : "";
  const eventDay = typeof raw.aqiqah_date === "string" ? raw.aqiqah_date.slice(0, 10) : "";
  const isoDay = /^\d{4}-\d{2}-\d{2}$/;
  const eventAge = (safari || astronaut || butterfly || melon || dino) && isoDay.test(birthDay) && isoDay.test(eventDay) && eventDay >= birthDay
    ? Number(eventDay.slice(0, 4)) - Number(birthDay.slice(0, 4))
    : 0;

  return {
    id: raw.id,
    slug: raw.slug,
    theme: raw.theme || "princess-fairytale",
    status: raw.status || (raw.is_active ? "active" : "draft"),
    category: "birthday",
    brand: resolveBrand(raw),
    coverImage: firstNonEmpty(raw.cover_image, raw.cover_photo),
    musicUrl: raw.music_url || null,
    videoUrl: firstNonEmpty(raw.video_url, raw.youtube_url),
    mapsUrl: firstNonEmpty(raw.maps_url, raw.location, raw.map_link),
    mapsEmbedUrl: firstNonEmpty(raw.maps_embed, raw.map_embed),
    opening: resolveOpening(raw),
    child: {
      name: raw.baby_name || "",
      photo: firstNonEmpty(raw.cover_image, raw.cover_photo),
      age: Number.isFinite(parsedAge) && parsedAge > 0 ? parsedAge : eventAge || null,
      birthDate: raw.birth_date ? formatDate(raw.birth_date) : null,
    },
    parents: {
      father: raw.father_name || "",
      mother: raw.mother_name || "",
    },
    event,
    gallery,
    gifts,
    giftShipping: live && (raw.theme === "teddy-bear-party" || safari || astronaut || butterfly || melon || dino) && raw.birthday_gift_recipient?.trim() && raw.birthday_gift_address?.trim()
      ? { recipient: raw.birthday_gift_recipient.trim(), address: raw.birthday_gift_address.trim() }
      : null,
  };
}

const SUPABASE_MEDIA_PREFIX =
  "https://tvjifuzhakaymzottdyf.supabase.co/storage/v1/object/public/invitation-assets/";

function routeEmergencyMedia(value: unknown): unknown {
  if (typeof value === "string") {
    if (!value.startsWith(SUPABASE_MEDIA_PREFIX)) return value;
    const [base, fragment] = value.split("#", 2);
    const path = base.slice(SUPABASE_MEDIA_PREFIX.length);
    const routed = "/media-fallback/" + path.split("/").map(encodeURIComponent).join("/");
    return fragment ? routed + "#" + fragment : routed;
  }
  if (Array.isArray(value)) return value.map(routeEmergencyMedia);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key.startsWith(SUPABASE_MEDIA_PREFIX)
          ? (routeEmergencyMedia(key) as string)
          : key,
        routeEmergencyMedia(item),
      ])
    );
  }
  return value;
}

export async function getInvitationBySlug(
  slug: string
): Promise<
  | ((InvitationData | AqiqahInvitationData | KhitanInvitationData | BirthdayInvitationData) & {
      showVistiqFooter: boolean;
    })
  | null
> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("invitations")
    .select(
      "*, clients:client_id(whatsapp, resellers:reseller_id(brand_name, logo_url, brand_color, brand_active, brand_expires_at, package, status))"
    )
    .eq("slug", slug)
    .single();

  // Emergency public fallback: when Supabase Fair Use restrictions return
  // 402 (or another transient read error), keep already-active invitations
  // available from the deployment snapshot. The snapshot contains only
  // invitations that were active when it was generated.
  const fallbackRaw = (publicInvitationFallback as Array<Record<string, any>>)
    .find((item) => item.slug === slug && item.is_active === true);
  const rawSource = !error && data ? data : fallbackRaw;
  const raw = rawSource ? (routeEmergencyMedia(rawSource) as Record<string, any>) : null;

  if (!raw) return null;

  // Only call the branding RPC when the live Supabase read succeeded.
  // During Fair Use restrictions the fallback snapshot already contains
  // reseller branding, so public invitations remain independent of Supabase.
  type PublicBrand = {
    brand_name: string | null;
    logo_url: string | null;
    brand_color: string | null;
  };
  let publicBrand: PublicBrand | null = null;
  // An explicit null also covers direct invitations in the emergency snapshot.
  let showVistiqFooter = raw.client_id === null;
  if (!error && data) {
    const [brandResult, footerResult] = await Promise.all([
      supabase.rpc("get_invitation_brand_by_slug", { p_slug: slug }).maybeSingle(),
      raw.client_id != null
        ? supabase.rpc("invitation_has_vistiq_footer", { p_slug: slug })
        : null,
    ]);
    publicBrand = brandResult.data as PublicBrand | null;
    showVistiqFooter ||= footerResult?.data === true;
  }

  const invitation =
    raw.category === "aqiqah"
      ? normalizeAqiqahInvitation(raw)
      : raw.category === "khitan"
      ? normalizeKhitanInvitation(raw)
      : raw.category === "birthday"
      ? normalizeBirthdayInvitation(raw, !error && Boolean(data))
      : normalizeInvitation(raw);

  if (publicBrand?.brand_name) {
    invitation.brand = {
      name: publicBrand.brand_name,
      logoUrl: publicBrand.logo_url || null,
      color: publicBrand.brand_color || null,
    };
  }

  return {
    ...invitation,
    showVistiqFooter: showVistiqFooter && !invitation.brand,
  };
}
