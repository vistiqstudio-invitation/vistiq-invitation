"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardSidebar from "@/components/admin/DashboardSidebar";
import { getResellerNavItems } from "@/components/reseller/navItems";
import { MUSIC_LIBRARY, MUSIC_CATEGORIES, musicCategoryForInvitation, type MusicCategory } from "@/lib/musicLibrary";
import styles from "@/styles/dashboard.module.css";


type Reseller = {
  id: string;
  package?: "reseller" | "reseller_brand";
  billing_model?: "legacy_commission" | "per_invitation";
  brand_name?: string | null;
  logo_url?: string | null;
  brand_color?: string | null;
  brand_active?: boolean;
};

type Invitation = {
  id: number;
  slug: string;
  category?: "wedding" | "aqiqah" | "khitan" | "birthday" | "custom";
  groom_name?: string;
  bride_name?: string;
  baby_name?: string;
};

function invitationLabel(item: Invitation) {
  const name =
    item.category === "aqiqah" || item.category === "khitan" || item.category === "birthday"
      ? item.baby_name || "-"
      : `${item.groom_name || "-"} & ${item.bride_name || "-"}`;
  return `${name} (/${item.slug})`;
}

export default function ResellerMusikPage() {
  const router = useRouter();
  const supabase = createClient();

  const [reseller, setReseller] = useState<Reseller | null>(null);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInvitationId, setSelectedInvitationId] = useState("");
  const [musicCategory, setMusicCategory] = useState<MusicCategory>("wedding");
  const filteredTracks = MUSIC_LIBRARY.filter((track) => track.category === musicCategory);
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const fetchInvitations = async (resellerId: string) => {
    const { data: clientsData } = await supabase
      .from("clients")
      .select("id")
      .eq("reseller_id", resellerId);

    const clientIds = (clientsData ?? []).map((c) => c.id);

    if (clientIds.length === 0) {
      setInvitations([]);
      setLoading(false);
      return;
    }

    const { data: invitationsData } = await supabase
      .from("invitations")
      .select("id, slug, category, groom_name, bride_name, baby_name")
      .in("client_id", clientIds)
      .order("created_at", { ascending: false });

    setInvitations(invitationsData ?? []);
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

      if (!currentReseller || currentReseller.package !== "reseller_brand") {
        setLoading(false);
        return;
      }

      fetchInvitations(currentReseller.id);
    };

    loadUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const applyTrack = async (trackUrl: string, trackId: string) => {
    if (!selectedInvitationId) {
      alert("Pilih undangan tujuan terlebih dahulu.");
      return;
    }

    setApplyingId(trackId);

    const { error } = await supabase
      .from("invitations")
      .update({ music_url: trackUrl })
      .eq("id", selectedInvitationId);

    setApplyingId(null);

    if (error) {
      alert(`Gagal menerapkan musik: ${error.message}`);
      return;
    }

    alert("Musik berhasil diterapkan ke undangan.");
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const isBrandPackage = reseller?.package === "reseller_brand";
  const brandingEnabled = reseller?.package === "reseller" || Boolean(reseller?.brand_active);
  const brandName = brandingEnabled && reseller?.brand_name ? reseller.brand_name : null;

  return (
    <main className={styles.page}>
      <DashboardSidebar
        brandTop={brandName ? brandName.toUpperCase() : "VISTIQ"}
        brandBottom={reseller?.package === "reseller_brand" ? "Mitra Brand" : "Reseller"}
        logoUrl={brandingEnabled ? reseller?.logo_url : null}
        accentColor={brandingEnabled ? reseller?.brand_color : null}
        items={getResellerNavItems(reseller?.package, reseller?.id, reseller?.billing_model)}
        activeKey="musik"
        notificationRole="reseller"
        onLogout={logout}
      />

      <section className={styles.content}>
        <header className={styles.header}>
          <div>
            <p className={styles.label}>MITRA BRAND MENU</p>
            <h1 className={styles.title}>Perpustakaan Musik</h1>
            <p className={styles.subtitle}>
              Pilih musik berdasarkan kategori acara, dengarkan, unduh, atau langsung terapkan ke undangan client Anda.
            </p>
          </div>
        </header>

        {loading ? (
          <p>Memuat...</p>
        ) : !isBrandPackage ? (
          <section className={styles.formCard}>
            <h2 className={styles.sectionTitle}>Khusus Mitra Brand</h2>
            <p>Fitur ini tetap tersedia untuk akun Mitra Brand lama. Pendaftaran saat ini hanya menyediakan paket Reseller.</p>
          </section>
        ) : (
          <>
            <section className={styles.formCard}>
              <h2 className={styles.sectionTitle}>Terapkan ke Undangan</h2>
              <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>
                Pilih undangan client Anda, lalu klik &quot;Gunakan&quot; pada musik yang diinginkan di daftar bawah.
              </p>

              {invitations.length === 0 ? (
                <p style={{ fontSize: 13.5, color: "#64748b" }}>Belum ada undangan client.</p>
              ) : (
                <select
                  value={selectedInvitationId}
                  onChange={(e) => {
                    setSelectedInvitationId(e.target.value);
                    const invitation = invitations.find((item) => String(item.id) === e.target.value);
                    if (invitation) setMusicCategory(musicCategoryForInvitation(invitation.category));
                  }}
                  className={styles.input}
                >
                  <option value="">-- Pilih Undangan --</option>
                  {invitations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {invitationLabel(item)}
                    </option>
                  ))}
                </select>
              )}
            </section>

            <section className={styles.tableWrap}>
              <h2 className={styles.sectionTitle}>Daftar Musik ({filteredTracks.length})</h2>
              <label style={{ display: "block", marginBottom: 16 }}>
                Kategori musik
                <select aria-label="Kategori musik" value={musicCategory} onChange={(event) => setMusicCategory(event.target.value as MusicCategory)} className={styles.input} style={{ marginTop: 8 }}>
                  {MUSIC_CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label} ({MUSIC_LIBRARY.filter((track) => track.category === category.value).length})</option>)}
                </select>
              </label>

              <div className={styles.table}>
                {filteredTracks.map((track) => (
                  <div key={track.id} className={styles.resellerRow}>
                    <div className={styles.resellerName}>
                      <strong>{track.title}</strong>
                      <p>{track.mood}</p>
                    </div>

                    <audio controls preload="none" src={track.url} style={{ height: 32, flex: "0 0 260px" }} />

                    <a href={track.url} download className={styles.button} style={{ fontSize: 12, padding: "8px 14px" }}>
                      Unduh
                    </a>

                    <button
                      onClick={() => applyTrack(track.url, track.id)}
                      disabled={applyingId === track.id}
                      className={styles.button}
                      style={{ fontSize: 12, padding: "8px 14px" }}
                    >
                      {applyingId === track.id ? "Menerapkan..." : "Gunakan"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </section>
    </main>
  );
}
