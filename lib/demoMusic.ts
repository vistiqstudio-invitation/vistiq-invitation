import { MUSIC_LIBRARY, type MusicCategory } from "@/lib/musicLibrary";

const PREFERRED_TRACK_BY_THEME: Record<string, string> = {
  "royal-emerald-aqiqah": "aqiqah-dalam-doa-kami",
  "blush-floral-aqiqah": "aqiqah-hadiah-terindah",
  "little-moon-aqiqah": "aqiqah-selamat-datang-cinta-kecil",
  "princess-fairytale": "birthday-hari-istimewa-putri-kecil",
  "pink-butterfly-bow-party": "birthday-hari-istimewa-putri-kecil",
  "space-explorer": "birthday-terbang-ke-bintang",
  "little-astronaut-party": "birthday-terbang-ke-bintang",
  "dinosaur-adventure": "birthday-petualangan-dino-kecil",
  "dino-adventure-party": "birthday-petualangan-dino-kecil",
  "superhero-city": "birthday-pahlawan-kecil",
  "teddy-bear-party": "birthday-selamat-ulang-tahun-untukmu",
};

// Demo data only: choose from the current category, with a stable selection
// per theme so reloading a demo never changes its song.
export function getDemoMusicUrl(category: MusicCategory, theme: string): string {
  const tracks = MUSIC_LIBRARY.filter((track) => track.category === category);
  const preferred = tracks.find((track) => track.id === PREFERRED_TRACK_BY_THEME[theme]);
  const seed = Array.from(theme).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  const track = preferred ?? tracks[seed % tracks.length];
  if (!track) throw new Error(`Musik demo kategori ${category} belum tersedia.`);
  return track.url;
}
