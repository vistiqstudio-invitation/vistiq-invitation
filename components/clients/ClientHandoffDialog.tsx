"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CLIENT_LOGIN_URL, clientHandoffMessage, clientHandoffWhatsApp, type ClientHandoff } from "@/lib/clientHandoff";
import styles from "./client-handoff.module.css";

type Props = ClientHandoff & {
  message?: string;
  children?: ReactNode;
  continueLabel?: string;
  onClose: () => void;
};

export default function ClientHandoffDialog(props: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [shared, setShared] = useState(false);
  const [status, setStatus] = useState("");
  const [copyFailed, setCopyFailed] = useState(false);
  const [copying, setCopying] = useState(false);
  const generatedMessage = clientHandoffMessage(props);
  const message = props.message
    ? `${props.message}\n\nPENTING: Link login di atas khusus client untuk mengelola undangan. Jangan bagikan email/password kepada tamu. Link untuk tamu berbeda. Kami akan mengabari ketika undangan siap dibagikan.`
    : generatedMessage;
  const whatsappUrl = clientHandoffWhatsApp(props.whatsapp, message);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    if (shared) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [shared]);

  const copy = async () => {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(message);
      setShared(true);
      setCopyFailed(false);
      setStatus("Info berhasil disalin. Tempelkan pesan ke chat pribadi client Anda.");
    } catch {
      setCopyFailed(true);
      setStatus("Belum berhasil menyalin. Pilih teks di bawah, lalu gunakan Salin pada perangkat Anda.");
    } finally { setCopying(false); }
  };

  const invitationOnly = !props.email;
  return (
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="client-handoff-title" aria-describedby="client-handoff-description"
      onCancel={(event) => { event.preventDefault(); if (shared) props.onClose(); }}>
      <div className={styles.header}>
        <span className={styles.badge}>LANGKAH SELANJUTNYA</span>
        <h2 id="client-handoff-title">{props.kind === "reset" ? "Password client berhasil direset" : props.kind === "invitation" ? "Undangan berhasil dibuat" : "Akun client berhasil dibuat"}</h2>
        <p id="client-handoff-description">{invitationOnly ? "Salin link undangan berikut untuk diberikan kepada client." : "Kirim info berikut ke chat pribadi client agar mereka tahu harus login melalui link yang mana."}</p>
      </div>
      <div className={styles.body}>
        {props.email && <section className={styles.loginCard} aria-label="Akun login client">
          <div className={styles.cardTitle}><span>1</span><h3>Untuk client: akun login</h3></div>
          <p>Untuk mengisi atau mengedit data dan melihat RSVP. Khusus client, jangan dibagikan ke tamu.</p>
          <dl><dt>Link login</dt><dd>{CLIENT_LOGIN_URL}</dd><dt>Nama client</dt><dd>{props.name}</dd><dt>Email</dt><dd>{props.email}</dd><dt>{props.kind === "reset" ? "Password sementara" : "Password"}</dt><dd>{props.password || "Gunakan password yang sudah dikirim sebelumnya."}</dd></dl>
          {!props.password && <p className={styles.note}>Belum menerima password? Buka menu Daftar Client dan gunakan Reset Password untuk menyiapkan akses baru.</p>}
        </section>}
        <section className={styles.guestCard} aria-label="Link undangan untuk tamu">
          <div className={styles.cardTitle}><span>{props.email ? "2" : "✓"}</span><h3>Untuk tamu: link undangan</h3></div>
          <p>Link untuk membuka undangan dan mengisi RSVP. Tamu tidak membutuhkan akun login.</p>
          {props.invitationUrl ? <><div className={styles.url}>{props.invitationUrl}</div><p className={styles.note}>{props.invitationActive ? "Sudah aktif — boleh dibagikan ke tamu." : "Masih draft — bagikan ke tamu setelah aktivasi selesai."}</p></> : <p className={styles.note}>Link tamu tersedia setelah undangan dibuat. Selesaikan data dan aktivasi undangan sebelum membagikannya.</p>}
        </section>
        {props.resellerNote && <div className={styles.activation}><strong>Petunjuk dashboard — tidak ikut dikirim ke client</strong><p>{props.resellerNote}</p></div>}
        {props.children}
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={copy} disabled={copying}>{copying ? "Menyalin…" : invitationOnly ? "Salin Link & Info Undangan" : "Salin Info Login untuk Client"}</button>
          {whatsappUrl ? <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={styles.whatsapp} onClick={() => {
            setShared(true);
            setStatus("Pesan disiapkan di WhatsApp. Tekan Kirim di WhatsApp untuk mengirimkannya ke client.");
          }}>Buka WhatsApp Client</a> : <p className={styles.note}>Nomor WhatsApp client belum tersedia atau belum valid. Salin info lalu kirim ke chat client secara manual.</p>}
        </div>
        <p role="status" aria-live="polite" className={styles.status}>{status || "Salin info atau buka pesan WhatsApp terlebih dahulu untuk melanjutkan."}</p>
        {copyFailed && <textarea readOnly aria-label="Info client untuk disalin manual" className={styles.manual} value={message} onFocus={(e) => e.currentTarget.select()} onCopy={() => { setShared(true); setStatus("Info disalin secara manual. Kirimkan ke chat pribadi client Anda."); }} />}
        <button type="button" className={styles.continue} disabled={!shared} onClick={() => { if (shared) props.onClose(); }}>{props.continueLabel || "Selesai, Kembali ke Dashboard"}</button>
      </div>
    </dialog>
  );
}
