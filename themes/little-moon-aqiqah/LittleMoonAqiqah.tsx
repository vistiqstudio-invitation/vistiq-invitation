/* eslint-disable @next/next/no-img-element */
"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useInvitation } from "@/components/InvitationProvider";
import { useMusicPlayer } from "@/hooks/useMusicPlayer";
import { useCountdown } from "@/hooks/useCountdown";
import { invitationCopy } from "@/lib/invitationCopy";
import type { AqiqahInvitationData } from "@/types/aqiqah";
import s from "./style.module.css";
import blushStyles from "../blush-floral-aqiqah/style.module.css";
import royalStyles from "../royal-emerald-aqiqah/style.module.css";

type Appearance = "moon" | "blush" | "royal";
const ArtThemeContext = createContext<Appearance>("moon");
const BLUSH_ART: Record<string, string> = {
  "02_star_cluster": "07_star_cluster",
  "05_mosque_silhouette": "12_bottom_decor",
  "07_flower_leaves": "05_flower_cluster",
  "10_footer_ornament": "10_footer_floral",
};
const ROYAL_ART: Record<string, string> = {
  "01_crescent_moon": "01_crescent_moon_emerald",
  "02_star_cluster": "07_geometric_cloud_ornament",
  "03_cloud": "03_cloud_ivory",
  "04_lantern": "02_lantern_emerald",
  "05_mosque_silhouette": "04_mosque_emerald",
  "06_islamic_arch": "05_islamic_arch_royal",
  "07_flower_leaves": "06_lamb_white",
  "08_gift_boxes": "08_royal_mosque_ornament",
  "09_photo_frame": "09_photo_frame_royal",
  "10_footer_ornament": "10_footer_royal",
  "11_ribbon_banner": "11_ribbon_banner_emerald",
  "12_bottom_decor": "08_royal_mosque_ornament",
};
const ROYAL_MOTION: Record<string, string> = { moon: "float-soft", lantern: "sway-soft", cloud: "drift-cloud", stars: "float-slow", mosque: "parallax-soft", arch: "scale-in", frame: "float-slow", footerFloat: "parallax-soft", bottomFloat: "parallax-soft", ribbonFloat: "float-slow", gifts: "parallax-soft" };
function Art({ file, motion, className = "", eager = false }: { file: string; motion: string; className?: string; eager?: boolean }) {
  const appearance = useContext(ArtThemeContext);
  const royal = appearance === "royal";
  const map = royal ? ROYAL_ART : appearance === "blush" ? BLUSH_ART : {};
  const resolved = map[file] || file;
  const folder = royal ? "royal-emerald-aqiqah" : appearance === "blush" ? "blush-floral-aqiqah" : "little-moon-aqiqah";
  const parallax = royal && ["04_mosque_emerald", "08_royal_mosque_ornament", "10_footer_royal"].includes(resolved);
  return <div className={`${s.art} ${className}`} data-art={resolved} data-parallax={parallax || undefined} aria-hidden="true"><img src={`/themes/${folder}/${resolved}.webp`} alt="" className={royal ? royalStyles[ROYAL_MOTION[motion] || motion] : s[motion] || blushStyles[motion]} loading={eager ? "eager" : "lazy"} decoding="async" /></div>;
}

function Heading({ children, ribbon = false }: { children: string; ribbon?: boolean }) {
  const blush = useContext(ArtThemeContext) === "blush";
  const curveId = useId();
  const curved = ribbon && blush;
  return <div className={ribbon ? s.ribbon : s.heading}>
    {ribbon && <Art file="11_ribbon_banner" motion="ribbonFloat" />}
    <h2 className={curved ? blushStyles.curvedHeading : undefined}>
      {curved ? <>
        <span className={blushStyles.accessibleHeading}>{children}</span>
        <svg className={blushStyles.curvedText} viewBox="0 0 360 132" aria-hidden="true" focusable="false">
          <defs><path id={curveId} d="M 54 83 Q 180 45 306 83" /></defs>
          <text><textPath href={`#${curveId}`} startOffset="50%" textAnchor="middle">{children}</textPath></text>
        </svg>
      </> : children}
    </h2>
  </div>;
}

// One observer serves the complete theme. Content stays visible if observers
// are unavailable; reduced-motion users never depend on a reveal to read it.
function useMoonMotion(opened: boolean, royal: boolean) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!node || !("IntersectionObserver" in window)) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let observer: IntersectionObserver | undefined;
    const setup = () => {
      observer?.disconnect();
      node.querySelectorAll<HTMLElement>("[data-reveal]").forEach(el => el.removeAttribute("data-reveal"));
      if (preference.matches) return;
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (el.hasAttribute("data-scene")) el.dataset.visible = String(entry.isIntersecting);
          else if (entry.isIntersecting) { el.dataset.reveal = "shown"; observer?.unobserve(el); }
        }
      }, { threshold: 0.08 });
      node.querySelectorAll<HTMLElement>("h1,h2,h3,p,label,button,a,figure,." + s.card + ",." + s.art + ",." + s.countTile).forEach((el, i) => {
        el.dataset.reveal = "pending";
        el.style.setProperty("--enter-delay", `${(i % 4) * 85}ms`);
        observer?.observe(el);
      });
      if (royal && !opened) {
        const cover = node.querySelector("section");
        const delays: [string, number][] = [["[data-art]", 0], ["p", 150], ["h1", 450], ["p[class*=parentNames]", 600], ["div[class*=guest] p", 750], ["div[class*=guest] h2", 850], ["button", 1000]];
        delays.forEach(([selector, delay]) => cover?.querySelectorAll<HTMLElement>(selector).forEach(el => el.style.setProperty("--enter-delay", `${delay}ms`)));
      }
      node.querySelectorAll("[data-scene]").forEach(el => observer?.observe(el));
    };
    setup();
    preference.addEventListener("change", setup);
    return () => { observer?.disconnect(); preference.removeEventListener("change", setup); };
  }, [opened, royal]);
  return root;
}

type Wish = { id: number; guest_name: string; attendance: string; message: string };
function Wishes({ id, guest }: { id: number; guest: string }) {
  const [entries, setEntries] = useState<Wish[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(6);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch(`/api/rsvp?invitationId=${id}`, { signal: controller.signal })
      .then(async response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(data => setEntries(data.items || []))
      .catch(() => { if (!controller.signal.aborted) setStatus("Ucapan belum dapat dimuat. Silakan muat ulang halaman."); });
    return () => controller.abort();
  }, [id]);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const guestName = String(fields.get("name") || "").trim();
    const message = String(fields.get("message") || "").trim();
    const attendance = String(fields.get("attendance"));
    if (!guestName || !message) { setStatus("Nama dan ucapan wajib diisi."); return; }
    setBusy(true); setStatus("");
    try {
      if (!id) {
        setEntries(previous => [{ id: Date.now(), guest_name: guestName, message, attendance }, ...previous]);
        setStatus("Contoh ucapan berhasil ditampilkan. Demo tidak menyimpan data.");
      } else {
        const response = await fetch("/api/rsvp", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invitationId: id, guestName, message, attendance, totalGuest: 1 }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Ucapan gagal dikirim.");
        setEntries(previous => [result.item, ...previous]);
        setStatus("Terima kasih, ucapan dan konfirmasi kehadiran Anda sudah tersimpan.");
      }
      form.reset();
    } catch (error) { setStatus(error instanceof Error ? error.message : "Gagal mengirim. Silakan coba lagi."); }
    finally { setBusy(false); }
  }
  return <>
    <form className={`${s.card} ${s.form}`} onSubmit={send}>
      <label>Nama Anda<input name="name" defaultValue={guest} required maxLength={120} autoComplete="name" /></label>
      <label>Konfirmasi kehadiran<select name="attendance" defaultValue="" required><option value="" disabled>Pilih kehadiran</option><option value="hadir">Hadir</option><option value="tidak">Tidak hadir</option></select></label>
      <label>Ucapan dan doa<textarea name="message" rows={4} required maxLength={1000} placeholder="Tuliskan doa terbaik untuk ananda…" /></label>
      <button className={s.button} disabled={busy}>{busy ? "Mengirim…" : "Kirim Ucapan"}</button>
      <p role="status">{status}</p>
    </form>
    <div className={s.wishes} aria-label="Daftar ucapan">
      {entries.slice(0, visible).map(entry => <article className={s.card} key={entry.id}><h3>{entry.guest_name}</h3><p className={s.eyebrow}>{entry.attendance === "hadir" ? "Hadir" : entry.attendance === "tidak" ? "Tidak hadir" : "Masih ragu"}</p><p>{entry.message}</p></article>)}
      {entries.length > visible && <button className={s.button} onClick={() => setVisible(v => v + 6)}>Lihat ucapan lainnya</button>}
    </div>
  </>;
}

function Copy({ value }: { value: string }) {
  const [status, setStatus] = useState("");
  return <><button className={s.button} onClick={async () => {
    try { await navigator.clipboard.writeText(value); setStatus("Nomor berhasil disalin."); }
    catch { setStatus("Silakan salin nomor di atas secara manual."); }
  }}>Salin Nomor</button><p role="status">{status}</p></>;
}

function Music({ url }: { url: string | null }) {
  const { audioRef, isPlaying, toggle } = useMusicPlayer(url);
  if (!url) return null;
  return <><audio ref={audioRef} src={url} loop preload="none" /><button className={s.musicButton} onClick={() => void toggle().catch(() => {})} aria-label={isPlaying ? "Jeda musik" : "Putar musik"}>♪</button></>;
}

export default function LittleMoonAqiqah({ invitation: i, appearance = "moon" }: { invitation: AqiqahInvitationData; appearance?: Appearance }) {
  const blush = appearance === "blush";
  const royal = appearance === "royal";
  const variant = royal ? royalStyles : blush ? blushStyles : {};
  const { opened, setOpened } = useInvitation();
  const guest = useSearchParams().get("to")?.trim() || "";
  const root = useMoonMotion(opened, royal);
  useEffect(() => {
    if (!royal) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame: number | null = null;
    const update = () => {
      frame = null;
      if (reduced.matches) return;
      const elements = Array.from(root.current?.querySelectorAll<HTMLElement>("[data-parallax]") || []);
      const offsets = elements.map(el => {
        const bounds = el.getBoundingClientRect();
        return Math.max(-7, Math.min(7, (window.innerHeight / 2 - bounds.top - bounds.height / 2) * .018));
      });
      elements.forEach((el, index) => el.style.setProperty("--royal-y", `${offsets[index].toFixed(2)}px`));
    };
    const schedule = () => { if (frame === null) frame = window.requestAnimationFrame(update); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => { window.removeEventListener("scroll", schedule); if (frame !== null) window.cancelAnimationFrame(frame); };
  }, [royal, opened, root]);
  const [selectedPhoto, setSelectedPhoto] = useState<number | null>(null);
  const touchStart = useRef<number | null>(null);
  const photoButton = useRef<HTMLButtonElement | null>(null);
  const gallery = i.gallery;
  const countdown = useCountdown(opened ? i.event?.rawDate : null);
  const childWord = i.baby.gender === "P" ? "Putri" : i.baby.gender === "L" ? "Putra" : "Buah hati";
  const parents = [i.parents.father, i.parents.mother].filter(Boolean).join(" & ");
  const [galleryStatus, setGalleryStatus] = useState("");
  const closePhoto = () => { setSelectedPhoto(null); photoButton.current?.focus(); };
  const previousPhoto = () => setSelectedPhoto(v => v === null ? null : (v - 1 + gallery.length) % gallery.length);
  const nextPhoto = () => setSelectedPhoto(v => v === null ? null : (v + 1) % gallery.length);
  useEffect(() => {
    if (selectedPhoto === null) return;
    const dialog = root.current?.querySelector<HTMLDialogElement>("dialog");
    dialog?.showModal();
    return () => dialog?.close();
  }, [selectedPhoto, root]);
  useEffect(() => {
    if (selectedPhoto === null) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [selectedPhoto]);

  return <ArtThemeContext.Provider value={appearance}><div ref={root} className={`${s.root} ${variant.root || ""}`}>
    {!opened ? <section className={`${s.cover} ${variant.cover || ""}`} data-scene data-visible="true">
      <Art file="04_lantern" motion="lantern" className={s.coverLantern} eager />
      <Art file="02_star_cluster" motion="stars" className={s.coverStars} eager />
      <p className={s.eyebrow}>Sebuah anugerah, sejuta rasa syukur</p>
      {royal ? <div className={royalStyles.coverSky}>
        <Art file="06_islamic_arch" motion="arch" className={royalStyles.coverArch} eager />
        <Art file="01_crescent_moon" motion="moon" className={royalStyles.coverMoon} eager />
      </div> : <Art file="01_crescent_moon" motion="moon" className={s.coverMoon} eager />}
      <Art file="03_cloud" motion="cloud" className={s.coverCloud} eager />
      {blush && <Art file="02_butterfly" motion="butterfly" className={blushStyles.coverButterfly} eager />}
      <p className={s.eyebrow}>Tasyakuran Aqiqah</p>
      <h1>{i.baby.name}</h1>
      {parents && <><p className={s.small}>{childWord} dari</p><p className={s.parentNames}>{parents}</p></>}
      <div className={s.guest}><p>Kepada Yth.<br />Bapak/Ibu/Saudara/i</p>{guest && <h2>{guest}</h2>}</div>
      <button className={s.button} onClick={() => { setOpened(true); window.scrollTo(0, 0); }}>Buka Undangan <span aria-hidden="true">↗</span></button>
      <Art file="05_mosque_silhouette" motion={blush ? "bottomFloat" : "mosque"} className={`${s.coverMosque} ${blush ? blushStyles.coverBottom : ""}`} eager />
      {royal && <Art file="06_lamb_white" motion="lamb" className={royalStyles.coverLamb} eager />}
    </section> : <>
      <section className={`${s.scene} ${s.welcome} ${variant.welcome || ""}`} id="home" data-opening-hero data-scene>
        <Art file="02_star_cluster" motion="stars" className={s.cornerStars} />
        <Art file={royal ? "07_geometric_cloud_ornament" : "01_crescent_moon"} motion={royal ? "ornament" : "moon"} className={s.introMoon} />
        <p className={s.arabic} lang="ar">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>
        <h2>{i.opening.greeting || "Assalamu’alaikum Warahmatullahi Wabarakatuh"}</h2>
        <p>{i.opening.title || invitationCopy.aqiqah.openingTitle}</p>
        <p>{i.opening.description || invitationCopy.aqiqah.openingDescription}</p>
        <Art file="10_footer_ornament" motion="footerFloat" className={s.dividerArt} />
      </section>

      <section className={`${s.scene} ${s.profile} ${variant.profile || ""}`} id="baby" data-scene>
        <p className={s.eyebrow}>Dengan penuh rasa syukur</p>
        <Heading>Permata Hati Kami</Heading>
        <figure className={`${s.portrait} ${variant.portrait || ""}`}>
          {i.baby.photo ? <img className={s.babyPhoto} src={i.baby.photo} alt={i.baby.name} loading="lazy" /> : <div className={s.photoPlaceholder}><span>✦</span><p>Anugerah terindah</p></div>}
          <Art file="09_photo_frame" motion="frame" className={s.photoFrame} />
        </figure>
        <h2 className={s.babyName}>{i.baby.name}</h2>
        {parents && <><p>{childWord} tercinta dari</p><h3>{parents}</h3></>}
        {(i.baby.birthDate || i.baby.birthPlace) && <p className={s.birth}>Lahir {i.baby.birthPlace ? `di ${i.baby.birthPlace}${i.baby.birthDate ? ", " : ""}` : ""}{i.baby.birthDate}</p>}
        <Art file="07_flower_leaves" motion={royal ? "lamb" : "leaves"} className={s.profileFlower} />
      </section>

      {i.event && <section className={`${s.scene} ${s.event} ${variant.event || ""}`} id="event" data-scene>
        <Heading ribbon>Acara Aqiqah</Heading>
        <Art file="06_islamic_arch" motion="arch" className={s.eventArch} />
        <div className={`${s.card} ${s.eventCard}`}>
          <p className={s.eyebrow}>Tasyakuran Aqiqah</p>
          <h3>{i.event.date}</h3>
          <p>{i.event.time}</p><div className={s.rule} />
          <p className={s.eyebrow}>Bertempat di</p><p>{i.event.location}</p>
          {i.mapsUrl && <a className={s.button} href={i.mapsUrl} target="_blank" rel="noreferrer">Lihat Lokasi ↗</a>}
        </div>
        {i.mapsEmbedUrl && <iframe className={s.map} src={i.mapsEmbedUrl} title="Peta lokasi acara aqiqah" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />}
        {i.event.rawDate && <div className={s.countdownBlock}><h2>Menuju Hari Bahagia</h2>
          <div className={s.countdown}>{([["Hari", countdown.days], ["Jam", countdown.hours], ["Menit", countdown.minutes], ["Detik", countdown.seconds]] as const).map(([label, value]) => <div className={s.countTile} key={label}><strong>{String(value).padStart(2, "0")}</strong><span>{label}</span></div>)}</div>
          {countdown.isPast && <p>Hari bahagia telah tiba. Terima kasih atas doa Anda.</p>}
        </div>}
      </section>}

      {gallery.length > 0 && <section className={`${s.scene} ${s.gallerySection} ${variant.gallerySection || ""}`} id="gallery" data-scene>
        <Art file="03_cloud" motion="cloud" className={s.galleryCloud} />
        {royal && <Art file="04_lantern" motion="lantern" className={royalStyles.galleryLantern} />}
        <p className={s.eyebrow}>Cerita kecil, kenangan indah</p><Heading>Galeri Ananda</Heading>
        <p className={s.small}>Geser untuk melihat foto · Sentuh untuk memperbesar</p>
        <div className={s.gallery} aria-label="Galeri foto bayi">{gallery.map((photo, index) => <button className={s.galleryPhoto} key={`${photo}-${index}`} aria-label={`Perbesar foto ${index + 1}`} onClick={event => { photoButton.current = event.currentTarget; setSelectedPhoto(index); setGalleryStatus(""); }}><img src={photo} alt={`Kenangan ${i.baby.name}, foto ${index + 1}`} loading="lazy" /></button>)}</div>
        <Art file="02_star_cluster" motion="stars" className={s.galleryStars} />
        {blush && <Art file="02_butterfly" motion="butterfly" className={blushStyles.galleryButterfly} />}
        {royal && <Art file="06_lamb_white" motion="lamb" className={royalStyles.galleryLamb} />}
      </section>}

      {i.videoUrl && <section className={s.scene} data-scene><Heading>Kenangan Bergerak</Heading>{/\.(mp4|webm)(?:[?#]|$)/i.test(i.videoUrl) ? <video className={s.video} src={i.videoUrl} controls preload="metadata" /> : <iframe className={s.video} title="Video ananda" src={i.videoUrl.replace(/https?:\/\/youtu\.be\/([^?]+)/, "https://www.youtube.com/embed/$1").replace(/https?:\/\/(?:www\.)?youtube\.com\/watch\?v=([^&]+).*/, "https://www.youtube.com/embed/$1")} allowFullScreen loading="lazy" />}</section>}

      <section className={`${s.scene} ${s.prayer} ${variant.prayer || ""}`} data-scene>
        <Art file="04_lantern" motion="lantern" className={s.prayerLantern} />
        <p className={s.eyebrow}>Semoga berkah selalu menyertai</p><Heading>Doa untuk Ananda</Heading>
        <p>{i.opening.quote || `Ya Allah, jadikanlah ${i.baby.name} anak yang ${i.baby.gender === "P" ? "salehah" : "saleh"}, sehat, berbakti kepada kedua orang tua, dan senantiasa dalam lindungan serta kasih sayang-Mu.`}</p>
        {i.opening.quoteSource && <p className={s.small}>{i.opening.quoteSource}</p>}
        <p className={s.amen}>Aamiin Ya Rabbal ‘Alamiin</p>
      </section>

      <section className={s.scene} id="rsvp" data-scene><Heading ribbon>Ucapan & Doa</Heading><p>Kehadiran dan doa Anda adalah hadiah terindah bagi keluarga kami.</p><Wishes id={i.id} guest={guest} /></section>

      {i.gifts.length > 0 && <section className={`${s.scene} ${s.gift}`} id="gift" data-scene>
        <Art file="08_gift_boxes" motion="gifts" className={s.giftArt} /><Heading ribbon>Tanda Kasih</Heading>
        <p>Doa restu Anda sudah sangat berarti. Jika ingin berbagi tanda kasih, dapat melalui:</p>
        {i.gifts.map((account, index) => <div key={index} className={`${s.card} ${s.giftCard}`}><p className={s.eyebrow}>{account.owner}</p><h3>{account.bankName}</h3><p className={s.accountNumber}>{account.accountNumber}</p>{account.accountName && <p>a.n. {account.accountName}</p>}{account.accountNumber && <Copy value={account.accountNumber} />}</div>)}
      </section>}

      <footer className={`${s.scene} ${s.footer} ${variant.footer || ""}`} data-scene>
        <Art file="10_footer_ornament" motion="footerFloat" className={s.dividerArt} />
        <Heading>Terima Kasih</Heading><p>{i.closingGreeting || invitationCopy.aqiqah.closing}</p>
        <p>Wassalamu’alaikum Warahmatullahi Wabarakatuh</p><h2>{i.baby.name}</h2>{parents && <p>Keluarga {parents}</p>}
        <Art file="12_bottom_decor" motion="bottomFloat" className={s.bottomArt} />
        <p className={s.brand}>{i.brand?.name || "Vistiq Invitation"}</p>
      </footer>
      <Music url={i.musicUrl} />
    </>}

    {selectedPhoto !== null && <dialog className={s.lightbox} aria-label="Foto galeri diperbesar" onCancel={event => { event.preventDefault(); closePhoto(); }} onClick={event => { if (event.target === event.currentTarget) closePhoto(); }} onKeyDown={event => { if (event.key === "ArrowRight") nextPhoto(); if (event.key === "ArrowLeft") previousPhoto(); }}>
      <button className={s.close} onClick={closePhoto} autoFocus aria-label="Tutup foto">×</button>
      <img src={gallery[selectedPhoto]} alt={`Foto ${selectedPhoto + 1} dari ${gallery.length}`} onError={() => setGalleryStatus("Foto tidak dapat dimuat. Silakan pilih foto berikutnya.")} onTouchStart={event => { touchStart.current = event.changedTouches[0].clientX; }} onTouchEnd={event => { if (touchStart.current === null) return; const delta = event.changedTouches[0].clientX - touchStart.current; if (delta < -35) nextPhoto(); if (delta > 35) previousPhoto(); touchStart.current = null; }} />
      <div className={s.lightboxControls}><button onClick={previousPhoto} aria-label="Foto sebelumnya">←</button><p>{selectedPhoto + 1} / {gallery.length}</p><button onClick={nextPhoto} aria-label="Foto berikutnya">→</button></div><p role="status">{galleryStatus}</p>
    </dialog>}
  </div></ArtThemeContext.Provider>;
}
