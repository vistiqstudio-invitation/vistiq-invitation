import type { AqiqahInvitationData } from "@/types/aqiqah";
import { AQIQAH_COVER_BY_THEME } from "@/lib/themeCoverImages";

const DEMO_MUSIC_URL = "/music-library/acoustic-garden.mp3";

export const COVER_BY_THEME = AQIQAH_COVER_BY_THEME;

const BABY_PHOTO_BY_THEME: Record<string, string> = {
  "little-moon-aqiqah": "/photos/akikah-zaitun-baby.jpg",
  "akikah-nur": "/photos/akikah-nur-demo.webp",
  "akikah-zaitun": "/photos/akikah-zaitun-baby.jpg",
  "akikah-ceria": "/photos/akikah-ceria-demo.webp",
  "akikah-anugerah": "/photos/akikah-anugerah-demo.webp",
  "akikah-safir": "/photos/akikah-safir-demo.webp",
  "akikah-kasih": "/photos/akikah-kasih-demo.webp",
  "akikah-damai": "/photos/akikah-damai-baby.jpg",
};

const GALLERY_BY_THEME: Record<string, string[]> = {
  "little-moon-aqiqah": Array.from({length: 6}, (_, i) => `/photos/akikah-zaitun-gallery-${i + 1}.jpg`),
  "akikah-nur": ["/photos/akikah-nur-demo.webp"],
  "akikah-zaitun": [
    "/photos/akikah-zaitun-gallery-1.jpg",
    "/photos/akikah-zaitun-gallery-2.jpg",
    "/photos/akikah-zaitun-gallery-3.jpg",
    "/photos/akikah-zaitun-gallery-4.jpg",
    "/photos/akikah-zaitun-gallery-5.jpg",
    "/photos/akikah-zaitun-gallery-6.jpg",
  ],
  "akikah-ceria": ["/photos/akikah-ceria-demo.webp"],
  "akikah-anugerah": ["/photos/akikah-anugerah-demo.webp"],
  "akikah-safir": ["/photos/akikah-safir-demo.webp"],
  "akikah-kasih": ["/photos/akikah-kasih-demo.webp"],
  "akikah-damai": [
    "/photos/akikah-damai-gallery-1.jpg",
    "/photos/akikah-damai-gallery-2.jpg",
    "/photos/akikah-damai-gallery-3.jpg",
    "/photos/akikah-damai-gallery-4.jpg",
    "/photos/akikah-damai-gallery-5.jpg",
    "/photos/akikah-damai-gallery-6.jpg",
  ],
};

// One shared sample aqiqah invitation used to demo every akikah theme, the
// same "identical data, only theme/cover/photo/music differ" pattern as
// getDemoInvitation() for weddings.
export function getDemoAqiqahInvitation(theme: string): AqiqahInvitationData {
  return {
    id: 0,
    slug: `demo-akikah-${theme}`,
    theme,
    status: "active",
    category: "aqiqah",

    brand: null,

    coverImage: COVER_BY_THEME[theme] || null,
    musicUrl: DEMO_MUSIC_URL,
    videoUrl: null,

    mapsUrl: "https://maps.google.com",
    mapsEmbedUrl: "https://www.google.com/maps?q=Jakarta&output=embed",

    opening: { greeting: null, title: null, description: null, quote: null, quoteSource: null },

    baby: {
      name: theme === "little-moon-aqiqah" ? "Muhammad Azzam" : "Muhammad Rayyan Athallah",
      gender: "L",
      photo: BABY_PHOTO_BY_THEME[theme] || null,
      birthDate: theme === "little-moon-aqiqah" ? "Minggu, 13 Desember 2026" : "Senin, 12 Mei 2026",
      birthPlace: "Jakarta",
    },

    parents: {
      father: "Rizky Pratama",
      mother: "Nabila Putri",
    },

    event: {
      date: theme === "little-moon-aqiqah" ? "Minggu, 20 Desember 2026" : "Minggu, 20 September 2026",
      rawDate: theme === "little-moon-aqiqah" ? "2026-12-20T10:00:00+07:00" : "2026-09-20T10:00:00",
      time: "10.00 WIB",
      location: "Kediaman Keluarga, Jl. Melati No. 12, Jakarta",
    },

    gallery: GALLERY_BY_THEME[theme] || [],

    gifts: [
      {
        owner: "Orang Tua Bayi",
        bankName: "BCA",
        accountNumber: "1234567890",
        accountName: "Rizky Pratama",
      },
    ],
  };
}
