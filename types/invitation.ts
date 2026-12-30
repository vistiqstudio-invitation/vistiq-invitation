export type StoryItem = {
  year: string;
  title: string;
  description: string;
};

export type EventItem = {
  name: string;
  date: string;
  rawDate: string | null;
  time: string;
  location: string;
  mapsUrl?: string | null;
};

export type Brand = {
  name: string;
  logoUrl: string | null;
  color: string | null;
} | null;

// The opening greeting block (eyebrow, title paragraph, courtesy text,
// verse/quote+citation) shown near the top of most themes. Every field is
// nullable - null means "use this theme's own hardcoded default text".
// Shared across all 3 categories since it's the same editable block.
export type OpeningText = {
  greeting: string | null;
  title: string | null;
  description: string | null;
  quote: string | null;
  quoteSource: string | null;
};

export type InvitationData = {
  id: number;
  slug: string;
  theme: string;
  status: string;
  category: "wedding";

  // Reseller white-label branding, if this invitation's client belongs to
  // a reseller with an active branding package. Null means "show the
  // default Vistiq Invitation branding".
  brand: Brand;

  // Optional per-invitation display order and physical gift destination.
  brideFirst?: boolean;
  giftShippingAddress?: string | null;

  // Nomor WhatsApp pemesan/tuan rumah untuk konfirmasi gift.
  contactWhatsapp?: string | null;

  coverImage: string | null;
  backgroundPhoto?: string | null;
  musicUrl: string | null;
  videoUrl: string | null;
  // Optional external Instagram, TikTok, YouTube, or other live-stream URL.
  liveStreamingUrl?: string | null;

  mapsUrl: string | null;
  mapsEmbedUrl: string | null;

  opening: OpeningText;
  closingGreeting?: string | null;

  groom: {
    name: string;
    nickname?: string | null;
    parents: string | null;
    photo: string | null;
    instagram: string | null;
  };

  bride: {
    name: string;
    nickname?: string | null;
    parents: string | null;
    photo: string | null;
    instagram: string | null;
  };

  story: StoryItem[];
  storyPhotos?: Array<string | null>;
  customSectionPhotos?: Partial<Record<"beginning" | "journey" | "forever" | "story-background" | "gift" | "rsvp" | "wishes" | "closing", string>>;
  events: EventItem[];
  // Acara utama yang ditampilkan pada cover. Resepsi diprioritaskan,
  // lalu fallback ke acara pertama bila data resepsi belum tersedia.
  coverEvent: EventItem | null;
  gallery: string[];
  galleryLayout?: "auto" | "portrait" | "landscape" | "square";
  galleryPositions?: Record<string, { x: number; y: number }>;

  gifts: GiftAccount[];
};

export type GiftAccount = {
  // "Mempelai Pria"/"Mempelai Wanita" for wedding invitations, "Orang Tua
  // Bayi" for aqiqah - kept as a plain string since gift accounts are
  // shared across both invitation categories.
  owner: string;
  bankName: string | null;
  accountNumber: string | null;
  accountName: string | null;
};
