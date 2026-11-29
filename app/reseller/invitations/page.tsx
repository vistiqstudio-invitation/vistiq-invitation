"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { publicInvitationUrl } from "@/lib/publicInvitationUrl";
import DashboardSidebar from "@/components/admin/DashboardSidebar";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { getResellerNavItems } from "@/components/reseller/navItems";
import { themeList, aqiqahThemeList, khitanThemeList, birthdayThemeList } from "@/lib/theme";
import SmartCoverEditor from "@/components/SmartCoverEditor";
import ThemePreviewPanel from "@/components/ThemePreviewPanel";
import { MUSIC_LIBRARY } from "@/lib/musicLibrary";
import { uploadMediaToR2 } from "@/lib/uploadMedia";
import { INVITATION_ACTIVATION_FEE } from "@/lib/resellerBilling";
import { useSavedInvitation } from "@/hooks/useSavedInvitation";
import ClientHandoffDialog from "@/components/clients/ClientHandoffDialog";
import type { ClientHandoff } from "@/lib/clientHandoff";
import styles from "@/styles/dashboard.module.css";

const ADMIN_WHATSAPP = "6281371338032";

type PhotoField = "cover_photo" | "bride_photo" | "groom_photo" | "music_url";

type Reseller = {
  id: string;
  status?: string;
  brand_name?: string | null;
  logo_url?: string | null;
  brand_color?: string | null;
  brand_active?: boolean;
  package?: "reseller" | "reseller_brand";
  brand_expires_at?: string | null;
  billing_model?: "legacy_commission" | "per_invitation";
};

type Client = {
  id: string;
  name: string;
  email?: string;
  whatsapp?: string;
};

type Invitation = {
  id: number;
  slug: string;
  theme?: string;
  category?: "wedding" | "aqiqah" | "khitan" | "birthday";
  groom_name?: string;
  bride_name?: string;
  baby_name?: string;
  client_id?: string;
  is_active?: boolean;
  client_price?: number | null;
  created_at: string;
};

type Transaction = {
  id: string;
  client_id: string;
  status?: string;
  invitation_id?: number | null;
  transaction_type?: "legacy_client_sale" | "invitation_activation";
  midtrans_redirect_url?: string | null;
  payment_link_expires_at?: string | null;
};

type InvitationCategory = "wedding" | "aqiqah" | "khitan" | "birthday";

const initialForm = {
  client_id: "",
  category: "" as "" | InvitationCategory,
  slug: "",
  theme: "",
  // Only used/shown for reseller_brand package resellers - they keep 100%
  // of this, no commission tracked. Empty string = not set yet.
  client_price: "",
  groom_name: "",
  bride_name: "",
  groom_nickname: "",
  bride_nickname: "",
  groom_parent: "",
  bride_parent: "",
  groom_instagram: "",
  bride_instagram: "",

  akad_date: "",
  akad_time: "",
  akad_location: "",
  resepsi_date: "",
  reception_time: "",
  reception_location: "",
  maps_url: "",

  opening_greeting: "",
  opening_title: "",
  opening_description: "",
  opening_quote: "",
  opening_quote_source: "",

  youtube_url: "",

  story_1_year: "",
  story_1_title: "",
  story_1_desc: "",
  story_2_year: "",
  story_2_title: "",
  story_2_desc: "",
  story_3_year: "",
  story_3_title: "",
  story_3_desc: "",
  story_4_year: "",
  story_4_title: "",
  story_4_desc: "",
  story_5_year: "",
  story_5_title: "",
  story_5_desc: "",

  groom_bank_name: "",
  groom_bank_account: "",
  groom_bank_holder: "",
  bride_bank_name: "",
  bride_bank_account: "",
  bride_bank_holder: "",
  music_url: "",

  cover_photo: "",
  bride_photo: "",
  groom_photo: "",
  gallery_photos: [] as string[],

  // Aqiqah-only fields - a separate, much smaller field set for the
  // "aqiqah" category (see supabase/sql/019_add_aqiqah_category.sql).
  baby_name: "",
  child_nickname: "",
  baby_gender: "",
  father_name: "",
  mother_name: "",
  birth_date: "",
  birth_place: "",
  aqiqah_date: "",
  aqiqah_time: "",
  aqiqah_location: "",
  gift_bank_name: "",
  gift_account_number: "",
  gift_account_name: "",
};

type FormState = typeof initialForm;

export default function ResellerInvitationsPage() {
  const router = useRouter();
  const supabase = createClient();

  const [reseller, setReseller] = useState<Reseller | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [transactionsByClientId, setTransactionsByClientId] = useState<Record<string, Transaction>>({});
  const [activationsByInvitationId, setActivationsByInvitationId] = useState<Record<number, Transaction>>({});
  const [loading, setLoading] = useState(true);
  const savedId = useSavedInvitation(loading);
  const [saving, setSaving] = useState(false);
  const [handoff, setHandoff] = useState<ClientHandoff | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [activatingId, setActivatingId] = useState<number | null>(null);
  const [payingId, setPayingId] = useState<number | null>(null);

  const [form, setForm] = useState<FormState>(initialForm);

  useEffect(() => {
    const onClientCreated = (event: Event) => {
      const client = (event as CustomEvent<Client>).detail;
      if (!client?.id || !client.email) return;
      setClients((current) => [client, ...current.filter((item) => item.id !== client.id)]);
      setForm((current) => ({ ...current, client_id: client.id }));
    };
    window.addEventListener("vistiq:client-created", onClientCreated);
    return () => window.removeEventListener("vistiq:client-created", onClientCreated);
  }, []);

  const fetchData = async (resellerId: string) => {
    const { data: clientsData } = await supabase
      .from("clients")
      .select("id, name, email, whatsapp")
      .eq("reseller_id", resellerId)
      .order("created_at", { ascending: false });

    setClients(clientsData ?? []);

    const clientIds = (clientsData ?? []).map((c) => c.id);

    if (clientIds.length === 0) {
      setInvitations([]);
      setActivationsByInvitationId({});
      setLoading(false);
      return;
    }

    const { data: invitationsData } = await supabase
      .from("invitations")
      .select("id, slug, theme, category, groom_name, bride_name, baby_name, client_id, is_active, client_price, created_at")
      .in("client_id", clientIds)
      .order("created_at", { ascending: false });

    setInvitations(invitationsData ?? []);

    const { data: transactionsData } = await supabase
      .from("transactions")
      .select("id, client_id, invitation_id, transaction_type, status, midtrans_redirect_url, payment_link_expires_at")
      .in("client_id", clientIds)
      .order("created_at", { ascending: false });

    const transactionMap: Record<string, Transaction> = {};
    const activationMap: Record<number, Transaction> = {};
    for (const t of transactionsData ?? []) {
      if (t.transaction_type === "invitation_activation" && t.invitation_id) {
        activationMap[Number(t.invitation_id)] = t as Transaction;
      } else if (!(t.client_id in transactionMap)) {
        transactionMap[t.client_id] = t;
      }
    }
    setTransactionsByClientId(transactionMap);
    setActivationsByInvitationId(activationMap);

    setLoading(false);
  };

  useEffect(() => {
    const loadUser = async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        router.push("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authUser.id)
        .single();

      if (!profile || profile.role !== "reseller") {
        router.push("/login");
        return;
      }

      const { data: resellerData } = await supabase
        .from("resellers")
        .select("*")
        .eq("user_id", authUser.id);

      const currentReseller = resellerData?.[0] || null;
      setReseller(currentReseller);

      if (!currentReseller) {
        setLoading(false);
        return;
      }

      fetchData(currentReseller.id);
    };

    loadUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const set = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const makeSlug = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/&/g, "dan")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  const autoSlug = () => {
    if (form.category !== "wedding") {
      if (!form.baby_name.trim()) {
        alert(form.category === "aqiqah" ? "Nama bayi wajib diisi." : "Nama anak wajib diisi.");
        return;
      }
    } else if (!form.groom_name.trim() || !form.bride_name.trim()) {
      alert("Nama mempelai pria dan wanita wajib diisi.");
      return;
    }

    const text =
      form.category === "aqiqah"
        ? `akikah-${form.baby_name}`
        : form.category === "khitan"
        ? `khitan-${form.baby_name}`
        : form.category === "birthday"
        ? `ulang-tahun-${form.baby_name}`
        : `${form.groom_name}-${form.bride_name}`;
    set("slug", makeSlug(text));
  };

  const setCategory = (category: "" | InvitationCategory) => {
    setForm((prev) => ({
      ...prev,
      category,
      theme: "",
    }));
  };

  const uploadToStorage = async (file: File, folder: string) => {
    if (!reseller) return "";

    try {
      return await uploadMediaToR2(file, folder, `reseller-${reseller.id}`);
    } catch (error) {
      alert(`Upload gagal: ${error instanceof Error ? error.message : "File gagal diunggah."}`);
      return "";
    }
  };

  const uploadSingleFile = async (file: File, field: PhotoField) => {
    const publicUrl = await uploadToStorage(file, field);
    if (!publicUrl) return;
    set(field, publicUrl);
  };

  const uploadGalleryFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const selectedFiles = Array.from(files);

    if (form.gallery_photos.length + selectedFiles.length > 10) {
      alert("Maksimal 10 foto galeri.");
      return;
    }

    const uploadedUrls: string[] = [];

    for (const file of selectedFiles) {
      const url = await uploadToStorage(file, "gallery");
      if (url) uploadedUrls.push(url);
    }

    setForm((prev) => ({
      ...prev,
      gallery_photos: [...prev.gallery_photos, ...uploadedUrls],
    }));
  };

  const removeGalleryPhoto = (index: number) => {
    setForm((prev) => ({
      ...prev,
      gallery_photos: prev.gallery_photos.filter((_, i) => i !== index),
    }));
  };

  const addInvitation = async () => {
    if (!form.client_id) {
      alert("Pilih client terlebih dahulu.");
      return;
    }

    if (!form.category) {
      alert("Pilih kategori terlebih dahulu.");
      return;
    }

    if (!form.theme) {
      alert("Pilih tema terlebih dahulu.");
      return;
    }

    if (form.category !== "wedding") {
      if (!form.baby_name.trim()) {
        alert(form.category === "aqiqah" ? "Nama bayi wajib diisi." : "Nama anak wajib diisi.");
        return;
      }
    } else if (!form.groom_name.trim() || !form.bride_name.trim()) {
      alert("Nama mempelai pria dan wanita wajib diisi.");
      return;
    }

    if (!form.slug.trim()) {
      alert("Slug wajib diisi.");
      return;
    }

    const cleanSlug = makeSlug(form.slug);
    if (!cleanSlug) {
      alert("Slug tidak valid. Gunakan huruf atau angka.");
      return;
    }

    setSaving(true);

    const payload = {
      ...form,
      slug: cleanSlug,
      groom_nickname: form.groom_nickname.trim() || null,
      bride_nickname: form.bride_nickname.trim() || null,
      child_nickname: form.category === "khitan" ? (form.child_nickname.trim() || null) : null,
      akad_date: form.akad_date || null,
      resepsi_date: form.resepsi_date || null,
      aqiqah_date: form.aqiqah_date || null,
      birth_date: form.birth_date || null,
      baby_gender: form.baby_gender || null,
      client_price: form.client_price ? Number(form.client_price) : null,
    };

    const { error } = await supabase.from("invitations").insert(payload);

    setSaving(false);

    if (error) {
      alert(`Gagal membuat undangan: ${error.message}`);
      return;
    }

    setForm(initialForm);
    if (reseller) fetchData(reseller.id);
    const client = clients.find((item) => item.id === payload.client_id);
    setHandoff({
      kind: "invitation", name: client?.name || "Client", email: client?.email, whatsapp: client?.whatsapp,
      invitationUrl: publicInvitationUrl(cleanSlug), invitationActive: false,
      activationNote: reseller?.billing_model === "per_invitation"
        ? `Undangan masih draft. Bayar aktivasi Rp${INVITATION_ACTIVATION_FEE.toLocaleString("id-ID")} di daftar undangan agar link tamu bisa digunakan. Akun client yang belum aktif ikut aktif setelah pembayaran.`
        : "Undangan masih draft. Hubungi admin untuk verifikasi dan aktivasi sebelum link dibagikan kepada tamu.",
    });
  };

  const copyLink = async (slug: string) => {
    const url = publicInvitationUrl(slug);
    await navigator.clipboard.writeText(url);
    alert("Link undangan berhasil disalin.");
  };

  const openPreview = (slug: string) => {
    window.open(`/preview/${slug}`, "_blank");
  };

  const activateInvitation = async (id: number) => {
    if (!reseller) return;

    setActivatingId(id);
    const response = await fetch("/api/reseller/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: "invitation", id }),
    });
    const result = await response.json();
    setActivatingId(null);

    if (!response.ok) {
      alert(result.error || "Gagal mengaktifkan undangan.");
      return;
    }

    await fetchData(reseller.id);
    alert("Undangan berhasil diaktifkan.");
  };

  const payInvitationActivation = async (id: number) => {
    setPayingId(id);
    const response = await fetch("/api/reseller/invitation-activation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invitationId: id }),
    });
    const result = await response.json();
    setPayingId(null);

    if (!response.ok) {
      if (result.orderId) {
        window.location.assign(`/pembayaran/status?order_id=${encodeURIComponent(result.orderId)}`);
        return;
      }
      alert(result.error || "Tagihan aktivasi gagal dibuat.");
      return;
    }
    if (result.active) {
      if (reseller) await fetchData(reseller.id);
      alert("Undangan sudah aktif.");
      return;
    }
    if (result.paymentUrl) window.location.assign(result.paymentUrl);
  };

  const deleteInvitation = async (id: number, name: string) => {
    if (!confirm(`Hapus undangan "${name}" secara permanen? Tindakan ini tidak bisa dibatalkan.`)) return;

    setDeletingId(id);
    const { error } = await supabase.from("invitations").delete().eq("id", id);
    setDeletingId(null);

    if (error) {
      alert(`Gagal menghapus undangan: ${error.message}`);
      return;
    }

    if (reseller) fetchData(reseller.id);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const brandNotExpired =
    !reseller?.brand_expires_at || new Date(reseller.brand_expires_at) > new Date();
  const canSelfActivate = reseller?.package === "reseller_brand"
    && reseller?.billing_model === "legacy_commission"
    && reseller?.status === "active" && Boolean(reseller?.brand_active) && brandNotExpired;
  const canDeleteInvitation = canSelfActivate;

  const adminActivationLink = (invitation: Invitation, clientName?: string) => {
    const message = `Halo Admin Vistiq, mohon bantu verifikasi dan aktivasi client reseller saya.\n\nClient: ${clientName || "-"}\nUndangan: /${invitation.slug}\n\nMohon diperiksa dan diaktifkan. Terima kasih.`;
    return `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(message)}`;
  };
  const brandingEnabled = reseller?.package === "reseller"
    || (reseller?.package === "reseller_brand" && Boolean(reseller?.brand_active) && brandNotExpired);
  const brandName = brandingEnabled && reseller?.brand_name ? reseller.brand_name : null;
  const brandStyle = brandingEnabled && reseller?.brand_color
    ? ({ "--accent": reseller.brand_color } as React.CSSProperties)
    : undefined;

  return (
    <main className={styles.page} style={brandStyle}>
      {handoff && <ClientHandoffDialog {...handoff} continueLabel="Lanjut ke Daftar Undangan" onClose={() => setHandoff(null)} />}
      <DashboardSidebar
        brandTop={brandName ? brandName.toUpperCase() : "VISTIQ"}
        brandBottom={reseller?.package === "reseller_brand" ? "Mitra Brand" : "Reseller"}
        logoUrl={brandingEnabled ? reseller?.logo_url : null}
        accentColor={brandingEnabled ? reseller?.brand_color : null}
        items={getResellerNavItems(reseller?.package, reseller?.id, reseller?.billing_model)}
        activeKey="invitations"
        notificationRole="reseller"
        onLogout={logout}
      />

      <section className={styles.content}>
        <header className={styles.header}>
          <div>
            <p className={styles.label}>{brandName ? `${brandName} DASHBOARD` : "RESELLER DASHBOARD"}</p>
            <h1 className={styles.title}>Buat Undangan</h1>
            <p className={styles.subtitle}>
              Buat dan preview undangan client. Bagikan ke tamu setelah undangan diaktifkan.
            </p>
          </div>

          <button onClick={() => reseller && fetchData(reseller.id)} className={styles.button}>
            Refresh
          </button>
        </header>

        {loading ? (
          <p>Memuat data...</p>
        ) : !reseller ? (
          <section className={styles.warningBox}>
            <h2>Akun reseller belum terhubung.</h2>
          </section>
        ) : clients.length === 0 ? (
          <section className={styles.warningBox}>
            <h2>Belum ada client.</h2>
            <p>Tambahkan client dulu di halaman Daftar Client sebelum membuat undangan.</p>
          </section>
        ) : (
          <>
            <section className={styles.formCard}>
              <h2 className={styles.sectionTitle}>Client &amp; Tema</h2>

              <div className={styles.formGrid}>
                <select
                  value={form.client_id}
                  onChange={(e) => set("client_id", e.target.value)}
                  className={styles.input}
                >
                  <option value="" disabled>Pilih Client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={form.category}
                  onChange={(e) => setCategory(e.target.value as "" | InvitationCategory)}
                  className={styles.input}
                >
                  <option value="" disabled>Pilih Kategori</option>
                  <option value="wedding">Pernikahan</option>
                  <option value="aqiqah">Aqiqah</option>
                  <option value="khitan">Khitan</option>
                  <option value="birthday">Ulang Tahun</option>
                </select>

                <select
                  aria-label="Tema undangan"
                  value={form.theme}
                  onChange={(e) => set("theme", e.target.value)}
                  className={`${styles.input} ${styles.compactThemeSelect}`}
                  disabled={!form.category}
                >
                  <option value="" disabled>Pilih Tema</option>
                  {(form.category === "aqiqah"
                    ? aqiqahThemeList
                    : form.category === "khitan"
                    ? khitanThemeList
                    : form.category === "birthday"
                    ? birthdayThemeList
                    : themeList
                  ).map((theme) => (
                    <option key={theme.key} value={theme.key}>
                      {theme.label}
                    </option>
                  ))}
                </select>

                {form.category && form.theme ? (
                  <ThemePreviewPanel category={form.category} themeKey={form.theme} />
                ) : (
                  <div aria-hidden="true" />
                )}

                <div className={styles.slugRow}>
                  <input
                    placeholder="Slug, contoh: rizky-nabila"
                    value={form.slug}
                    onChange={(e) => set("slug", e.target.value)}
                    className={styles.input}
                  />

                  <button onClick={autoSlug} className={styles.smallButton}>
                    Auto
                  </button>
                </div>

                {reseller?.package !== "reseller_brand" && (
                  <div className={styles.input} style={{ display: "flex", alignItems: "center", color: "#92400e" }}>
                    Menunggu Aktivasi Admin — setelah data dan pembayaran client siap, hubungi Admin Vistiq melalui WhatsApp.
                  </div>
                )}

                {reseller?.package === "reseller_brand" && (
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Harga ke client Anda, contoh: 200000"
                    value={form.client_price}
                    onChange={(e) => set("client_price", e.target.value)}
                    className={styles.input}
                  />
                )}
              </div>

              {reseller?.package === "reseller_brand" && (
                <p className={styles.helpText} style={{ marginTop: -8 }}>
                  Harga jual kepada client bebas Anda tentukan. Untuk akun baru, biaya aktivasi Vistiq tetap Rp20.000 per undangan.
                </p>
              )}

              {form.category !== "wedding" ? (
                <>
                  <h2 className={styles.editSectionTitle}>
                    {form.category === "aqiqah" ? "Data Bayi & Orang Tua" : "Data Anak & Orang Tua"}
                  </h2>

                  <div className={styles.formGrid}>
                    <input
                      placeholder={form.category === "aqiqah" ? "Nama Bayi" : "Nama Anak"}
                      value={form.baby_name}
                      onChange={(e) => set("baby_name", e.target.value)}
                      className={styles.input}
                    />

                    {form.category === "khitan" && (
                      <input
                        placeholder="Nama Panggilan Anak (opsional), contoh: Sandika"
                        aria-label="Nama Panggilan Anak"
                        value={form.child_nickname}
                        onChange={(e) => set("child_nickname", e.target.value)}
                        className={styles.input}
                      />
                    )}

                    {form.category === "aqiqah" && (
                      <select
                        value={form.baby_gender}
                        onChange={(e) => set("baby_gender", e.target.value)}
                        className={styles.input}
                      >
                        <option value="">Jenis Kelamin</option>
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    )}

                    <input
                      type="date"
                      placeholder="Tanggal Lahir"
                      value={form.birth_date}
                      onChange={(e) => set("birth_date", e.target.value)}
                      className={styles.input}
                    />

                    <input
                      placeholder="Tempat Lahir"
                      value={form.birth_place}
                      onChange={(e) => set("birth_place", e.target.value)}
                      className={styles.input}
                    />

                    <input
                      placeholder="Nama Ayah"
                      value={form.father_name}
                      onChange={(e) => set("father_name", e.target.value)}
                      className={styles.input}
                    />

                    <input
                      placeholder="Nama Ibu"
                      value={form.mother_name}
                      onChange={(e) => set("mother_name", e.target.value)}
                      className={styles.input}
                    />
                  </div>

                  <h2 className={styles.editSectionTitle}>
                    Jadwal &amp; Lokasi Acara {
                      form.category === "birthday"
                        ? "Ulang Tahun"
                        : form.category === "khitan"
                        ? "Khitan"
                        : "Aqiqah"
                    }
                  </h2>

                  <div className={styles.formGrid}>
                    <input
                      type="date"
                      value={form.aqiqah_date}
                      onChange={(e) => set("aqiqah_date", e.target.value)}
                      className={styles.input}
                    />

                    <input
                      placeholder="Jam Acara, contoh: 10.00 WIB"
                      value={form.aqiqah_time}
                      onChange={(e) => set("aqiqah_time", e.target.value)}
                      className={styles.input}
                    />

                    <input
                      placeholder="Lokasi Acara"
                      value={form.aqiqah_location}
                      onChange={(e) => set("aqiqah_location", e.target.value)}
                      className={styles.input}
                      style={{ gridColumn: "1 / -1" }}
                    />

                    <input
                      placeholder="Google Maps URL"
                      value={form.maps_url}
                      onChange={(e) => set("maps_url", e.target.value)}
                      className={styles.input}
                      style={{ gridColumn: "1 / -1" }}
                    />
                  </div>

                  <h2 className={styles.editSectionTitle}>Kata Pembuka (opsional)</h2>
                  <p className={styles.helpText} style={{ marginTop: -8 }}>
                    Kosongkan untuk memakai teks bawaan tema ini.
                  </p>

                  <div className={styles.formGrid}>
                    <input
                      placeholder="Ucapan pembuka, contoh: Assalamu'alaikum Warahmatullahi Wabarakatuh"
                      value={form.opening_greeting}
                      onChange={(e) => set("opening_greeting", e.target.value)}
                      className={styles.input}
                      style={{ gridColumn: "1 / -1" }}
                    />

                    <textarea
                      placeholder="Kalimat pembuka utama"
                      value={form.opening_title}
                      onChange={(e) => set("opening_title", e.target.value)}
                      className={styles.textarea}
                      style={{ gridColumn: "1 / -1" }}
                    />

                    <textarea
                      placeholder="Kalimat ajakan/kehormatan"
                      value={form.opening_description}
                      onChange={(e) => set("opening_description", e.target.value)}
                      className={styles.textarea}
                      style={{ gridColumn: "1 / -1" }}
                    />

                    <textarea
                      placeholder="Kutipan/ayat (opsional)"
                      value={form.opening_quote}
                      onChange={(e) => set("opening_quote", e.target.value)}
                      className={styles.textarea}
                      style={{ gridColumn: "1 / -1" }}
                    />

                    <input
                      placeholder="Sumber kutipan, contoh: QS. Ar-Rum : 21"
                      value={form.opening_quote_source}
                      onChange={(e) => set("opening_quote_source", e.target.value)}
                      className={styles.input}
                      style={{ gridColumn: "1 / -1" }}
                    />
                  </div>

                  <h2 className={styles.editSectionTitle}>Video (opsional)</h2>

                  <div className={styles.formGrid}>
                    <input
                      placeholder="Link YouTube (opsional)"
                      value={form.youtube_url}
                      onChange={(e) => set("youtube_url", e.target.value)}
                      className={styles.input}
                      style={{ gridColumn: "1 / -1" }}
                    />
                  </div>

                  <h2 className={styles.editSectionTitle}>
                    Amplop Digital - {form.category === "khitan" ? "Kado untuk Ananda" : "Kado untuk Buah Hati"}
                  </h2>

                  <div className={styles.formGrid}>
                    <input
                      placeholder="Nama Bank"
                      value={form.gift_bank_name}
                      onChange={(e) => set("gift_bank_name", e.target.value)}
                      className={styles.input}
                    />

                    <input
                      placeholder="Nomor Rekening"
                      value={form.gift_account_number}
                      onChange={(e) => set("gift_account_number", e.target.value)}
                      className={styles.input}
                    />

                    <input
                      placeholder="Atas Nama"
                      value={form.gift_account_name}
                      onChange={(e) => set("gift_account_name", e.target.value)}
                      className={styles.input}
                      style={{ gridColumn: "1 / -1" }}
                    />
                  </div>
                </>
              ) : (
              <>
              <h2 className={styles.editSectionTitle}>Data Mempelai</h2>

              <div className={styles.formGrid}>
                <input
                  placeholder="Nama Mempelai Pria"
                  value={form.groom_name}
                  onChange={(e) => set("groom_name", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Nama Mempelai Wanita"
                  value={form.bride_name}
                  onChange={(e) => set("bride_name", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Nama Panggilan Pria (opsional)"
                  value={form.groom_nickname}
                  onChange={(e) => set("groom_nickname", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Nama Panggilan Wanita (opsional)"
                  value={form.bride_nickname}
                  onChange={(e) => set("bride_nickname", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Putra dari (nama orang tua pria)"
                  value={form.groom_parent}
                  onChange={(e) => set("groom_parent", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Putri dari (nama orang tua wanita)"
                  value={form.bride_parent}
                  onChange={(e) => set("bride_parent", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Instagram Mempelai Pria (opsional)"
                  value={form.groom_instagram}
                  onChange={(e) => set("groom_instagram", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Instagram Mempelai Wanita (opsional)"
                  value={form.bride_instagram}
                  onChange={(e) => set("bride_instagram", e.target.value)}
                  className={styles.input}
                />
              </div>

              <h2 className={styles.editSectionTitle}>Jadwal &amp; Lokasi Acara</h2>

              <div className={styles.formGrid}>
                <input
                  type="date"
                  value={form.akad_date}
                  onChange={(e) => set("akad_date", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Jam Akad, contoh: 08.00 WIB"
                  value={form.akad_time}
                  onChange={(e) => set("akad_time", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Lokasi Akad"
                  value={form.akad_location}
                  onChange={(e) => set("akad_location", e.target.value)}
                  className={styles.input}
                  style={{ gridColumn: "1 / -1" }}
                />

                <input
                  type="date"
                  value={form.resepsi_date}
                  onChange={(e) => set("resepsi_date", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Jam Resepsi, contoh: 11.00 WIB"
                  value={form.reception_time}
                  onChange={(e) => set("reception_time", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Lokasi Resepsi"
                  value={form.reception_location}
                  onChange={(e) => set("reception_location", e.target.value)}
                  className={styles.input}
                  style={{ gridColumn: "1 / -1" }}
                />

                <input
                  placeholder="Google Maps URL"
                  value={form.maps_url}
                  onChange={(e) => set("maps_url", e.target.value)}
                  className={styles.input}
                  style={{ gridColumn: "1 / -1" }}
                />
              </div>

              <h2 className={styles.editSectionTitle}>Kata Pembuka (opsional)</h2>
              <p className={styles.helpText} style={{ marginTop: -8 }}>
                Kosongkan untuk memakai teks bawaan tema ini.
              </p>

              <div className={styles.formGrid}>
                <input
                  placeholder="Ucapan pembuka, contoh: Assalamu'alaikum Warahmatullahi Wabarakatuh"
                  value={form.opening_greeting}
                  onChange={(e) => set("opening_greeting", e.target.value)}
                  className={styles.input}
                  style={{ gridColumn: "1 / -1" }}
                />

                <textarea
                  placeholder="Kalimat pembuka utama"
                  value={form.opening_title}
                  onChange={(e) => set("opening_title", e.target.value)}
                  className={styles.textarea}
                  style={{ gridColumn: "1 / -1" }}
                />

                <textarea
                  placeholder="Kalimat ajakan/kehormatan"
                  value={form.opening_description}
                  onChange={(e) => set("opening_description", e.target.value)}
                  className={styles.textarea}
                  style={{ gridColumn: "1 / -1" }}
                />

                <textarea
                  placeholder="Kutipan/ayat (opsional)"
                  value={form.opening_quote}
                  onChange={(e) => set("opening_quote", e.target.value)}
                  className={styles.textarea}
                  style={{ gridColumn: "1 / -1" }}
                />

                <input
                  placeholder="Sumber kutipan, contoh: QS. Ar-Rum : 21"
                  value={form.opening_quote_source}
                  onChange={(e) => set("opening_quote_source", e.target.value)}
                  className={styles.input}
                  style={{ gridColumn: "1 / -1" }}
                />
              </div>

              <h2 className={styles.editSectionTitle}>Love Story</h2>
              <p className={styles.helpText} style={{ marginTop: -8 }}>
                Bisa diisi sampai 5 bagian. Kosongkan part yang tidak digunakan.
              </p>

              {[1, 2, 3, 4, 5].map((n) => {
                const yearKey = `story_${n}_year` as keyof FormState;
                const titleKey = `story_${n}_title` as keyof FormState;
                const descKey = `story_${n}_desc` as keyof FormState;

                return (
                  <div key={n} className={styles.storyBlock}>
                    <div className={styles.storyGrid}>
                      <input
                        placeholder={`Part ${n} - Tahun / Label, contoh: 2021`}
                        value={form[yearKey] as string}
                        onChange={(e) => set(yearKey, e.target.value)}
                        className={styles.input}
                      />

                      <input
                        placeholder={`Part ${n} - Judul momen`}
                        value={form[titleKey] as string}
                        onChange={(e) => set(titleKey, e.target.value)}
                        className={styles.input}
                      />
                    </div>

                    <textarea
                      placeholder={`Part ${n} - Ceritakan momen ini...`}
                      value={form[descKey] as string}
                      onChange={(e) => set(descKey, e.target.value)}
                      className={styles.textarea}
                    />
                  </div>
                );
              })}

              <h2 className={styles.editSectionTitle}>Video Pre-Wedding</h2>

              <div className={styles.formGrid}>
                <input
                  placeholder="Link YouTube (opsional)"
                  value={form.youtube_url}
                  onChange={(e) => set("youtube_url", e.target.value)}
                  className={styles.input}
                  style={{ gridColumn: "1 / -1" }}
                />
              </div>

              <h2 className={styles.editSectionTitle}>Amplop Digital - Mempelai Pria</h2>

              <div className={styles.formGrid}>
                <input
                  placeholder="Nama Bank"
                  value={form.groom_bank_name}
                  onChange={(e) => set("groom_bank_name", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Nomor Rekening"
                  value={form.groom_bank_account}
                  onChange={(e) => set("groom_bank_account", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Atas Nama"
                  value={form.groom_bank_holder}
                  onChange={(e) => set("groom_bank_holder", e.target.value)}
                  className={styles.input}
                  style={{ gridColumn: "1 / -1" }}
                />
              </div>

              <h2 className={styles.editSectionTitle}>Amplop Digital - Mempelai Wanita</h2>

              <div className={styles.formGrid}>
                <input
                  placeholder="Nama Bank"
                  value={form.bride_bank_name}
                  onChange={(e) => set("bride_bank_name", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Nomor Rekening"
                  value={form.bride_bank_account}
                  onChange={(e) => set("bride_bank_account", e.target.value)}
                  className={styles.input}
                />

                <input
                  placeholder="Atas Nama"
                  value={form.bride_bank_holder}
                  onChange={(e) => set("bride_bank_holder", e.target.value)}
                  className={styles.input}
                  style={{ gridColumn: "1 / -1" }}
                />
              </div>
              </>
              )}

              <h2 className={styles.editSectionTitle}>Musik Latar (MP3)</h2>

              <MusicUploadBox
                value={form.music_url}
                onUpload={(file) => uploadSingleFile(file, "music_url")}
                onSelectLibrary={(url) => set("music_url", url)}
              />

              <h2 className={styles.editSectionTitle}>Upload Foto Utama</h2>

              <div className={styles.uploadGrid}>
                <UploadBox
                  title={
                    form.category === "aqiqah" ? "Foto Bayi" : form.category === "khitan" ? "Foto Anak" : "Foto Cover"
                  }
                  value={form.cover_photo}
                  onUpload={(file) => uploadSingleFile(file, "cover_photo")}
                />

                {form.category === "wedding" && (
                  <>
                    <UploadBox
                      title="Foto Mempelai Wanita"
                      value={form.bride_photo}
                      onUpload={(file) => uploadSingleFile(file, "bride_photo")}
                    />

                    <UploadBox
                      title="Foto Mempelai Pria"
                      value={form.groom_photo}
                      onUpload={(file) => uploadSingleFile(file, "groom_photo")}
                    />
                  </>
                )}
              </div>

              {form.category === "wedding" && form.cover_photo && (
                <SmartCoverEditor
                  value={form.cover_photo}
                  onChange={(value) => set("cover_photo", value)}
                  names={[form.groom_name, form.bride_name].filter(Boolean).join(" & ")}
                />
              )}

              <h2 className={styles.editSectionTitle}>Galeri Foto</h2>

              <div className={styles.galleryUploadBox}>
                <p className={styles.helpText}>Upload maksimal 10 foto galeri.</p>

                <label
                  className={styles.galleryDropZone}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    uploadGalleryFiles(e.dataTransfer.files);
                  }}
                >
                  <div className={styles.uploadIcon}>☁</div>
                  <strong>Drag &amp; drop foto galeri di sini</strong>
                  <span>atau klik untuk pilih file</span>

                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={form.gallery_photos.length >= 10}
                    onChange={(e) => uploadGalleryFiles(e.target.files)}
                    className={styles.hiddenInput}
                  />
                </label>

                <p className={styles.galleryCounter}>
                  Maksimal 10 foto - Saat ini: {form.gallery_photos.length}/10 foto
                </p>

                <div className={styles.galleryGrid}>
                  {form.gallery_photos.length === 0 ? (
                    <div className={styles.emptyGallery}>Belum ada foto galeri</div>
                  ) : (
                    form.gallery_photos.map((photo, index) => (
                      <div key={photo} className={styles.galleryItem}>
                        <img src={photo} alt={`Gallery ${index + 1}`} className={styles.galleryImage} />

                        <button
                          type="button"
                          onClick={() => removeGalleryPhoto(index)}
                          className={styles.deleteButton}
                        >
                          Hapus
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <button onClick={addInvitation} className={styles.button} disabled={saving} style={{ marginTop: 24 }}>
                {saving ? "Menyimpan..." : "Simpan Undangan"}
              </button>
            </section>

            <section className={styles.tableWrap}>
              <h2 className={styles.sectionTitle}>Undangan Client Saya</h2>

              {invitations.length === 0 ? (
                <p>Belum ada undangan.</p>
              ) : (
                <div className={styles.table}>
                  {invitations.map((item) => {
                    const transaction = item.client_id ? transactionsByClientId[item.client_id] : null;
                    const activation = activationsByInvitationId[item.id];
                    const client = clients.find((candidate) => candidate.id === item.client_id);

                    return (
                    <div
                      key={item.id}
                      id={savedId === String(item.id) ? `saved-invitation-${item.id}` : undefined}
                      className={savedId === String(item.id) ? `${styles.row} ${styles.savedInvitation}` : styles.row}
                    >
                      <div>
                        {savedId === String(item.id) && <p role="status" className={styles.saveSuccess}>Perubahan berhasil disimpan.</p>}
                        <strong>
                          {item.category === "aqiqah" || item.category === "khitan"
                            ? item.baby_name || "-"
                            : `${item.groom_name || "-"} & ${item.bride_name || "-"}`}
                        </strong>
                        <p>/{item.slug}</p>
                      </div>

                      <span className={styles.packageBadge}>{item.theme}</span>

                      {reseller?.package === "reseller_brand" && (
                        <span className={styles.packageBadge}>
                          {item.client_price
                            ? `Rp ${item.client_price.toLocaleString("id-ID")}`
                            : "Harga belum ditetapkan"}
                        </span>
                      )}

                      {reseller?.billing_model === "legacy_commission" && transaction && (
                        <span className={styles.packageBadge}>
                          {transaction.status === "paid" ? "LUNAS" : "MENUNGGU BAYAR"}
                        </span>
                      )}

                      <span className={styles.status}>
                        {item.is_active === false
                          ? reseller?.billing_model === "per_invitation"
                            ? activation?.status === "paid" ? "Pembayaran Diproses" : "Belum Diaktifkan"
                            : reseller?.package === "reseller_brand"
                            ? canSelfActivate ? "Siap Diaktifkan" : "Aktivasi Mandiri Belum Tersedia"
                            : "Menunggu Aktivasi Admin"
                          : "Aktif"}
                      </span>

                      {item.is_active === false && (
                        reseller?.billing_model === "per_invitation" ? (
                          <button
                            onClick={() => payInvitationActivation(item.id)}
                            disabled={payingId === item.id}
                            className={styles.miniButtonGreen}
                          >
                            {payingId === item.id
                              ? "Menyiapkan Pembayaran..."
                              : `Bayar Aktivasi Rp${INVITATION_ACTIVATION_FEE.toLocaleString("id-ID")}`}
                          </button>
                        ) : canSelfActivate ? (
                          <button
                            onClick={() => activateInvitation(item.id)}
                            disabled={activatingId === item.id}
                            className={styles.miniButtonGreen}
                          >
                            {activatingId === item.id ? "Mengaktifkan..." : "Aktifkan Undangan"}
                          </button>
                        ) : reseller?.package !== "reseller_brand" ? (
                          <a
                            href={adminActivationLink(item, client?.name)}
                            target="_blank"
                            rel="noreferrer"
                            className={styles.adminActivationButton}
                          >
                            <WhatsAppIcon />
                            Hubungi Admin untuk Aktivasi
                          </a>
                        ) : null
                      )}

                      <div className={styles.actions}>
                        <button
                          onClick={() => router.push(`/reseller/invitations/${item.id}`)}
                          className={styles.miniButton}
                        >
                          Edit
                        </button>

                        <button onClick={() => openPreview(item.slug)} className={styles.miniButton}>
                          Preview
                        </button>

                        <button onClick={() => copyLink(item.slug)} className={styles.miniButtonGreen}>
                          Copy
                        </button>

                        {canDeleteInvitation && (
                          <button
                            onClick={() =>
                              deleteInvitation(
                                item.id,
                                item.category === "aqiqah" || item.category === "khitan"
                                  ? item.baby_name || item.slug
                                  : `${item.groom_name || "-"} & ${item.bride_name || "-"}`
                              )
                            }
                            disabled={deletingId === item.id}
                            className={styles.miniButtonRed}
                          >
                            {deletingId === item.id ? "Menghapus..." : "Hapus"}
                          </button>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}

function UploadBox({
  title,
  value,
  onUpload,
}: {
  title: string;
  value: string;
  onUpload: (file: File) => void;
}) {
  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) onUpload(file);
  };

  return (
    <div className={styles.uploadBox}>
      <strong>{title}</strong>

      <label className={styles.dropZone} onDragOver={(e) => e.preventDefault()} onDrop={handleDrop}>
        {value ? (
          <img src={value} alt={title} className={styles.preview} />
        ) : (
          <div className={styles.dropContent}>
            <div className={styles.uploadIcon}>☁</div>
            <strong>Drag &amp; drop foto di sini</strong>
            <span>atau klik untuk pilih file</span>
          </div>
        )}

        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
          }}
          className={styles.hiddenInput}
        />
      </label>
    </div>
  );
}

function MusicUploadBox({
  value,
  onUpload,
  onSelectLibrary,
}: {
  value: string;
  onUpload: (file: File) => void;
  onSelectLibrary: (url: string) => void;
}) {
  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) onUpload(file);
  };

  return (
    <div>
      {value && (
        <audio controls src={value} className={styles.musicPlayer} style={{ marginBottom: 10 }} />
      )}

      <label className={styles.musicDropZone} onDragOver={(e) => e.preventDefault()} onDrop={handleDrop}>
        <div className={styles.dropContent}>
          <div className={styles.uploadIcon}>♪</div>
          <strong>{value ? "Ganti file MP3" : "Drag & drop file MP3 di sini"}</strong>
          <span>atau klik untuk pilih file</span>
        </div>

        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
          }}
          className={styles.hiddenInput}
        />
      </label>

      <p style={{ margin: "12px 0 6px", fontSize: 12, color: "#94a3b8", textAlign: "center" }}>
        atau
      </p>

      <select
        defaultValue=""
        onChange={(e) => {
          if (e.target.value) onSelectLibrary(e.target.value);
          e.target.value = "";
        }}
        className={styles.input}
      >
        <option value="">Pilih dari Pustaka Musik (aman hak cipta)...</option>
        {MUSIC_LIBRARY.map((track) => (
          <option key={track.id} value={track.url}>
            {track.title} - {track.mood}
          </option>
        ))}
      </select>
    </div>
  );
}
