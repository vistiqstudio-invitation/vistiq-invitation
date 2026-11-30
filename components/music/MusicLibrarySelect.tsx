"use client";

import { useState } from "react";
import { MUSIC_CATEGORIES, MUSIC_LIBRARY, musicCategoryForInvitation, type MusicCategory } from "@/lib/musicLibrary";

export default function MusicLibrarySelect({ category, onSelect, className }: {
  category: string;
  onSelect: (url: string) => void;
  className?: string;
}) {
  const [selectedCategory, setSelectedCategory] = useState<MusicCategory>(() => musicCategoryForInvitation(category));
  const tracks = MUSIC_LIBRARY.filter((track) => track.category === selectedCategory);

  return <div style={{ display: "grid", gap: 10 }}>
    <label>
      Kategori musik
      <select aria-label="Kategori musik" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value as MusicCategory)} className={className}>
        {MUSIC_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
    </label>
    <select aria-label="Pilih musik dari galeri" value="" onChange={(event) => { if (event.target.value) onSelect(event.target.value); }} className={className}>
      <option value="">Pilih musik ({tracks.length} lagu)...</option>
      {tracks.map((track) => <option key={track.id} value={track.url}>{track.title}</option>)}
    </select>
  </div>;
}
