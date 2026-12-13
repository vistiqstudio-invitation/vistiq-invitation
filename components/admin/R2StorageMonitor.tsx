"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const MINIMIZED_KEY = "vistiq.r2-monitor.minimized";

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toLocaleString("id-ID", { maximumFractionDigits: index >= 3 ? 2 : 1 })} ${units[index]}`;
}

export default function R2StorageMonitor() {
  const pathname = usePathname();
  const [usage, setUsage] = useState<{ objects: number; bytes: number; checkedAt: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [minimized, setMinimized] = useState(true);

  useEffect(() => {
    try {
      // Restore this browser's preference after the initial server render.
      setMinimized(localStorage.getItem(MINIMIZED_KEY) !== "false");
    } catch { /* The toggle also works when browser storage is unavailable. */ }
  }, []);

  const toggleMinimized = () => {
    const next = !minimized;
    setMinimized(next);
    try { localStorage.setItem(MINIMIZED_KEY, String(next)); } catch { /* Optional preference. */ }
  };

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/r2-usage", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal membaca R2.");
      setUsage(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membaca R2.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname === "/admin") refresh();
  }, [pathname, refresh]);

  if (pathname !== "/admin") return null;

  if (minimized) return (
    <button type="button" onClick={toggleMinimized} aria-label="Tampilkan Monitor Storage" aria-expanded={false}
      style={{ position: "fixed", right: 12, bottom: "max(12px, env(safe-area-inset-bottom))", zIndex: 50, display: "flex", alignItems: "center", gap: 7, minHeight: 44, padding: "9px 12px", border: "1px solid #dbe2ea", borderRadius: 24, background: "#fff", color: "#0f172a", boxShadow: "0 4px 16px rgba(15,23,42,.12)", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></svg>
      Storage R2
    </button>
  );

  return (
    <aside aria-label="Monitor Storage" style={{ position: "fixed", right: 12, bottom: "max(12px, env(safe-area-inset-bottom))", zIndex: 50, width: "min(250px, calc(100vw - 24px))", maxHeight: "calc(100dvh - 40px)", overflowY: "auto", boxSizing: "border-box", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, boxShadow: "0 8px 24px rgba(15,23,42,.12)", padding: 10, fontFamily: "inherit" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 8, fontWeight: 700, letterSpacing: ".06em", color: "#64748b" }}>CLOUDFLARE R2</div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", marginTop: 1 }}>Monitor Storage</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <button type="button" onClick={refresh} disabled={loading} style={{ border: "1px solid #dbe2ea", background: "#f8fafc", borderRadius: 7, padding: "4px 6px", cursor: loading ? "default" : "pointer", fontSize: 9, fontWeight: 700 }}>
          {loading ? "..." : "Refresh"}
        </button>
        <button type="button" onClick={toggleMinimized} aria-label="Minimalkan Monitor Storage" title="Minimalkan" aria-expanded={true}
          style={{ minWidth: 44, minHeight: 44, padding: 0, border: "1px solid #dbe2ea", background: "#f8fafc", color: "#334155", borderRadius: 7, fontSize: 22, lineHeight: 1, cursor: "pointer", flexShrink: 0 }}>−</button>
        </div>
      </div>

      {error ? <div style={{ marginTop: 7, fontSize: 9, color: "#b91c1c" }}>{error}</div> : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 8 }}>
          <div style={{ background: "#f8fafc", borderRadius: 8, padding: 7 }}>
            <div style={{ fontSize: 8, color: "#64748b" }}>Terpakai</div>
            <strong style={{ display: "block", marginTop: 2, fontSize: 13, color: "#0f172a" }}>{usage ? formatBytes(usage.bytes) : loading ? "..." : "-"}</strong>
          </div>
          <div style={{ background: "#f8fafc", borderRadius: 8, padding: 7 }}>
            <div style={{ fontSize: 8, color: "#64748b" }}>Total file</div>
            <strong style={{ display: "block", marginTop: 2, fontSize: 13, color: "#0f172a" }}>{usage ? usage.objects.toLocaleString("id-ID") : loading ? "..." : "-"}</strong>
          </div>
        </div>
      )}

      <div style={{ marginTop: 6, padding: "5px 7px", borderRadius: 7, background: "#f8fafc", fontSize: 8, lineHeight: 1.3, color: "#64748b" }}>
        <b style={{ color: "#334155" }}>Pantau penggunaan R2</b><br />
        Penyimpanan, operasi, dan batas gratis mengikuti akun Cloudflare.
      </div>

      {usage && <div style={{ marginTop: 5, fontSize: 7, color: "#94a3b8" }}>Dicek {new Date(usage.checkedAt).toLocaleString("id-ID")}</div>}
    </aside>
  );
}
