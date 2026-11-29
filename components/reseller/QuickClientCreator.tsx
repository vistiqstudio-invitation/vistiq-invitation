"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import ClientHandoffDialog from "@/components/clients/ClientHandoffDialog";

const ADD_CLIENT_VALUE = "__add_client__";

export default function QuickClientCreator() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [credentials, setCredentials] = useState<{ clientId: string; email: string; password: string } | null>(null);
  const [form, setForm] = useState({ name: "", email: "", whatsapp: "" });

  useEffect(() => {
    if (pathname !== "/reseller/invitations") return;

    const listeners = new Map<HTMLSelectElement, () => void>();
    const attachToClientSelect = () => {
      const selects = Array.from(document.querySelectorAll("select"));
      const clientSelect = selects.find((select) =>
        Array.from(select.options).some((option) => option.textContent?.trim() === "Pilih Client")
      );

      if (!clientSelect) return false;

      if (!Array.from(clientSelect.options).some((option) => option.value === ADD_CLIENT_VALUE)) {
        const option = document.createElement("option");
        option.value = ADD_CLIENT_VALUE;
        option.textContent = "+ Tambah Client Baru";
        clientSelect.appendChild(option);
      }

      if (listeners.has(clientSelect)) return true;

      const onChange = () => {
        if (clientSelect.value !== ADD_CLIENT_VALUE) return;
        clientSelect.value = "";
        clientSelect.dispatchEvent(new Event("change", { bubbles: true }));
        setCredentials(null);
        setError("");
        setOpen(true);
      };

      clientSelect.addEventListener("change", onChange);
      listeners.set(clientSelect, onChange);
      return true;
    };

    attachToClientSelect();
    const observer = new MutationObserver(() => attachToClientSelect());
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      for (const [select, listener] of listeners) select.removeEventListener("change", listener);
    };
  }, [pathname]);

  if (pathname !== "/reseller/invitations") return null;

  const submit = async () => {
    if (saving) return;
    if (!form.name.trim() || !form.email.trim()) {
      setError("Nama dan email client wajib diisi.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/create-client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, package_name: "Belum dipilih", sale_price: 0 }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Gagal menambahkan client.");
        return;
      }
      setCredentials({ clientId: result.clientId, email: result.email, password: result.password });
    } catch {
      setError("Gagal menghubungi server. Silakan coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const finish = () => {
    if (!credentials) return;
    window.dispatchEvent(new CustomEvent("vistiq:client-created", { detail: {
      id: credentials.clientId, name: form.name, email: credentials.email, whatsapp: form.whatsapp,
    } }));
    setCredentials(null);
    setOpen(false);
    setForm({ name: "", email: "", whatsapp: "" });
  };

  if (credentials) return <ClientHandoffDialog
    name={form.name} email={credentials.email} password={credentials.password} whatsapp={form.whatsapp}
    resellerNote="Lanjutkan membuat undangan dan lengkapi datanya. Aktivasi undangan diurus oleh reseller melalui dashboard reseller. Client hanya membayar sesuai penawaran reseller."
    continueLabel="Lanjut Buat Undangan"
    onClose={finish}
  />;

  return open ? (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(2,20,38,.58)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ width: "min(100%, 460px)", background: "white", borderRadius: 24, padding: 24, boxShadow: "0 24px 70px rgba(0,0,0,.28)" }}>
        <>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "start", marginBottom: 18 }}>
              <div>
                <div style={{ fontSize: 21, fontWeight: 800, color: "#102a43" }}>Tambah Client Baru</div>
                <div style={{ marginTop: 5, fontSize: 13, lineHeight: 1.5, color: "#64748b" }}>Isi data client baru, lalu lanjutkan membuat undangan.</div>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                disabled={saving}
                onClick={() => setOpen(false)}
                style={{ flex: "0 0 auto", border: "1px solid #d7e1ea", background: "#eef3f8", color: "#17324a", borderRadius: 12, width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 700, lineHeight: 1, cursor: "pointer", boxShadow: "0 2px 7px rgba(15,42,67,.08)" }}
              >
                ×
              </button>
            </div>

            <div style={{ display: "grid", gap: 12 }}>
              <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Nama client" style={inputStyle} />
              <input type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} placeholder="Email client untuk login" style={inputStyle} />
              <input value={form.whatsapp} onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))} placeholder="WhatsApp client (opsional)" style={inputStyle} />
            </div>

            {error && <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, background: "#fff1f2", color: "#be123c", fontSize: 13 }}>{error}</div>}

            <button type="button" disabled={saving} onClick={submit} style={{ width: "100%", marginTop: 18, border: 0, borderRadius: 14, padding: "14px 16px", background: "var(--accent, #1863ad)", color: "white", fontWeight: 800, fontSize: 15, opacity: saving ? .65 : 1 }}>
              {saving ? "Membuat Client..." : "Simpan Client"}
            </button>
        </>

      </div>
    </div>
  ) : null;
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  border: "1px solid #cbd5e1",
  borderRadius: 12,
  padding: "13px 14px",
  fontSize: 15,
  color: "#0f172a",
  background: "white",
  outline: "none",
};
