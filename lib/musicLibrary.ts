export const MUSIC_CATEGORIES = [
  { value: "wedding", label: "Wedding" },
  { value: "khitan", label: "Khitan" },
  { value: "aqiqah", label: "Akikah" },
  { value: "birthday", label: "Ulang Tahun" },
] as const;

export type MusicCategory = typeof MUSIC_CATEGORIES[number]["value"];
export type MusicTrack = {
  id: string;
  title: string;
  mood: string;
  category: MusicCategory;
  url: string;
};

export function musicCategoryForInvitation(category?: string): MusicCategory {
  return MUSIC_CATEGORIES.find((item) => item.value === category)?.value ?? "wedding";
}

// The current catalog follows the owner's categorized music collection.
// Older audio URLs remain available for invitations that already use them.
export const MUSIC_LIBRARY: MusicTrack[] = [
  {
    "id": "aqiqah-dalam-doa-kami",
    "title": "Dalam Doa Kami",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/dalam-doa-kami.mp3"
  },
  {
    "id": "aqiqah-doa-untukmu-nak",
    "title": "Doa Untukmu, Nak",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/doa-untukmu-nak.mp3"
  },
  {
    "id": "aqiqah-hadiah-terindah",
    "title": "Hadiah Terindah",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/hadiah-terindah.mp3"
  },
  {
    "id": "aqiqah-hadirmu-melengkapi",
    "title": "Hadirmu Melengkapi",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/hadirmu-melengkapi.mp3"
  },
  {
    "id": "aqiqah-hari-paling-bahagia",
    "title": "Hari Paling Bahagia",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/hari-paling-bahagia.mp3"
  },
  {
    "id": "aqiqah-rumah-ini-ceria",
    "title": "Rumah Ini Ceria",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/rumah-ini-ceria.mp3"
  },
  {
    "id": "aqiqah-selamat-datang-cinta-kecil",
    "title": "Selamat Datang, Cinta Kecil",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/selamat-datang-cinta-kecil.mp3"
  },
  {
    "id": "aqiqah-tumbuh-dalam-cinta-nya",
    "title": "Tumbuh Dalam Cinta-Nya",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/tumbuh-dalam-cinta-nya.mp3"
  },
  {
    "id": "aqiqah-tumbuhlah-bersama-cinta",
    "title": "Tumbuhlah Bersama Cinta",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/tumbuhlah-bersama-cinta.mp3"
  },
  {
    "id": "aqiqah-untukmu-sepanjang-hidup",
    "title": "Untukmu Sepanjang Hidup",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/untukmu-sepanjang-hidup.mp3"
  },
  {
    "id": "aqiqah-lagu-11",
    "title": "فرح قلوبنا",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/lagu-11.mp3"
  },
  {
    "id": "aqiqah-lagu-12",
    "title": "نور بيتنا (Versi 2)",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/lagu-12.mp3"
  },
  {
    "id": "aqiqah-lagu-13",
    "title": "نور بيتنا",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/lagu-13.mp3"
  },
  {
    "id": "aqiqah-lagu-14",
    "title": "هدية من السماء (Versi 2)",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/lagu-14.mp3"
  },
  {
    "id": "aqiqah-lagu-15",
    "title": "هدية من السماء",
    "mood": "Akikah",
    "category": "aqiqah",
    "url": "/music-library/collection-20261130/aqiqah/lagu-15.mp3"
  },
  {
    "id": "khitan-gentle-khitan-elegy",
    "title": "Gentle Khitan Elegy",
    "mood": "Khitan",
    "category": "khitan",
    "url": "/music-library/collection-20261130/khitan/gentle-khitan-elegy.mp3"
  },
  {
    "id": "khitan-hari-bahagiaku",
    "title": "Hari Bahagiaku",
    "mood": "Khitan",
    "category": "khitan",
    "url": "/music-library/collection-20261130/khitan/hari-bahagiaku.mp3"
  },
  {
    "id": "khitan-hilal-bayram",
    "title": "Hilal Bayramı",
    "mood": "Khitan",
    "category": "khitan",
    "url": "/music-library/collection-20261130/khitan/hilal-bayram.mp3"
  },
  {
    "id": "khitan-hilal-merayas",
    "title": "Hilal Merayası",
    "mood": "Khitan",
    "category": "khitan",
    "url": "/music-library/collection-20261130/khitan/hilal-merayas.mp3"
  },
  {
    "id": "khitan-khitan-joy",
    "title": "Khitan Joy",
    "mood": "Khitan",
    "category": "khitan",
    "url": "/music-library/collection-20261130/khitan/khitan-joy.mp3"
  },
  {
    "id": "birthday-hari-ini-milikmu",
    "title": "Hari Ini Milikmu",
    "mood": "Ulang Tahun",
    "category": "birthday",
    "url": "/music-library/collection-20261130/birthday/hari-ini-milikmu.mp3"
  },
  {
    "id": "birthday-hari-ini-ulang-tahunku",
    "title": "Hari Ini Ulang Tahunku",
    "mood": "Ulang Tahun",
    "category": "birthday",
    "url": "/music-library/collection-20261130/birthday/hari-ini-ulang-tahunku.mp3"
  },
  {
    "id": "birthday-hari-istimewa-putri-kecil",
    "title": "Hari Istimewa Putri Kecil",
    "mood": "Ulang Tahun",
    "category": "birthday",
    "url": "/music-library/collection-20261130/birthday/hari-istimewa-putri-kecil.mp3"
  },
  {
    "id": "birthday-hari-spesialku",
    "title": "Hari Spesialku",
    "mood": "Ulang Tahun",
    "category": "birthday",
    "url": "/music-library/collection-20261130/birthday/hari-spesialku.mp3"
  },
  {
    "id": "birthday-pahlawan-kecil",
    "title": "Pahlawan Kecil",
    "mood": "Ulang Tahun",
    "category": "birthday",
    "url": "/music-library/collection-20261130/birthday/pahlawan-kecil.mp3"
  },
  {
    "id": "birthday-petualangan-dino-kecil",
    "title": "Petualangan Dino Kecil",
    "mood": "Ulang Tahun",
    "category": "birthday",
    "url": "/music-library/collection-20261130/birthday/petualangan-dino-kecil.mp3"
  },
  {
    "id": "birthday-selamat-ulang-tahun-untukmu",
    "title": "Selamat Ulang Tahun Untukmu",
    "mood": "Ulang Tahun",
    "category": "birthday",
    "url": "/music-library/collection-20261130/birthday/selamat-ulang-tahun-untukmu.mp3"
  },
  {
    "id": "birthday-terbang-ke-bintang",
    "title": "Terbang ke Bintang",
    "mood": "Ulang Tahun",
    "category": "birthday",
    "url": "/music-library/collection-20261130/birthday/terbang-ke-bintang.mp3"
  },
  {
    "id": "wedding-acoustic-garden",
    "title": "Acoustic Garden",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/acoustic-garden.mp3"
  },
  {
    "id": "wedding-cherry-blossom-garden-versi-2",
    "title": "Cherry Blossom Garden (Versi 2)",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/cherry-blossom-garden-versi-2.mp3"
  },
  {
    "id": "wedding-cherry-blossom-garden",
    "title": "Cherry Blossom Garden",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/cherry-blossom-garden.mp3"
  },
  {
    "id": "wedding-cinematic-love",
    "title": "Cinematic Love",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/cinematic-love.mp3"
  },
  {
    "id": "wedding-elegant-waltz",
    "title": "Elegant Waltz",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/elegant-waltz.mp3"
  },
  {
    "id": "wedding-gulumseme-aksam",
    "title": "Gülümseme Akşam",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/gulumseme-aksam.mp3"
  },
  {
    "id": "wedding-hari-ini-di-ranah-minang",
    "title": "Hari Ini di Ranah Minang",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/hari-ini-di-ranah-minang.mp3"
  },
  {
    "id": "wedding-majestic-royal-javanese-versi-2",
    "title": "Majestic Royal Javanese (Versi 2)",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/majestic-royal-javanese-versi-2.mp3"
  },
  {
    "id": "wedding-majestic-royal-javanese",
    "title": "Majestic Royal Javanese",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/majestic-royal-javanese.mp3"
  },
  {
    "id": "wedding-menua-bersamamu",
    "title": "Menua Bersamamu",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/menua-bersamamu.mp3"
  },
  {
    "id": "wedding-midnight-in-the-lounge-versi-2",
    "title": "Midnight in the Lounge (Versi 2)",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/midnight-in-the-lounge-versi-2.mp3"
  },
  {
    "id": "wedding-midnight-in-the-lounge",
    "title": "Midnight in the Lounge",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/midnight-in-the-lounge.mp3"
  },
  {
    "id": "wedding-midnight-in-the-palace-versi-2",
    "title": "Midnight in the Palace (Versi 2)",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/midnight-in-the-palace-versi-2.mp3"
  },
  {
    "id": "wedding-midnight-in-the-palace",
    "title": "Midnight in the Palace",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/midnight-in-the-palace.mp3"
  },
  {
    "id": "wedding-our-forever-begins",
    "title": "Our Forever Begins",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/our-forever-begins.mp3"
  },
  {
    "id": "wedding-raden-ayu",
    "title": "Raden Ayu",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/raden-ayu.mp3"
  },
  {
    "id": "wedding-romantic-piano",
    "title": "Romantic Piano",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/romantic-piano.mp3"
  },
  {
    "id": "wedding-sacred-wedding",
    "title": "Sacred Wedding",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/sacred-wedding.mp3"
  },
  {
    "id": "wedding-sah-dalam-doa",
    "title": "Sah Dalam Doa",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/sah-dalam-doa.mp3"
  },
  {
    "id": "wedding-shadows-of-the-sacred-grove",
    "title": "Shadows of the Sacred Grove",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/shadows-of-the-sacred-grove.mp3"
  },
  {
    "id": "wedding-takdir-yang-kupilih",
    "title": "Takdir Yang Kupilih",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/takdir-yang-kupilih.mp3"
  },
  {
    "id": "wedding-traditional-java-romance",
    "title": "Traditional Java Romance",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/traditional-java-romance.mp3"
  },
  {
    "id": "wedding-tropical-sunset-love",
    "title": "Tropical Sunset Love",
    "mood": "Wedding",
    "category": "wedding",
    "url": "/music-library/collection-20261130/wedding/tropical-sunset-love.mp3"
  }
];
