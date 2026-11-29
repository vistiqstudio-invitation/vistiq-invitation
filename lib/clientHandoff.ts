export const CLIENT_LOGIN_URL = "https://www.vistiqinvitation.com/login";

export type ClientHandoff = {
  kind?: "created" | "reset" | "invitation";
  name: string;
  email?: string;
  password?: string;
  whatsapp?: string;
  invitationUrl?: string;
  invitationActive?: boolean;
  /** Dashboard-only instructions. Never include in messages sent to clients. */
  resellerNote?: string;
};

export function clientHandoffMessage(data: ClientHandoff) {
  const lines = [`Halo ${data.name || "Kak"}, berikut informasi undangan Anda.`];
  if (data.email) {
    lines.push("", "AKUN LOGIN CLIENT (khusus Anda)", `Link login: ${CLIENT_LOGIN_URL}`, `Email: ${data.email}`,
      data.password ? `Password${data.kind === "reset" ? " sementara" : ""}: ${data.password}` : "Password: gunakan password akun yang sudah Anda terima sebelumnya.",
      "Gunakan akun ini untuk mengisi/edit data undangan dan melihat RSVP. Jangan bagikan informasi login kepada tamu.");
  }
  if (data.invitationUrl) {
    lines.push("", "LINK UNDANGAN UNTUK TAMU", data.invitationUrl,
      data.invitationActive ? "Link ini siap dibagikan kepada tamu." : "Undangan sedang disiapkan. Kami akan mengabari ketika link undangan siap dibagikan kepada tamu.");
  } else {
    lines.push("", "Link undangan untuk tamu berbeda dari link login di atas. Kami akan memberikan link tamu ketika undangan sudah siap dibagikan.");
  }
  if (data.password) lines.push("", "Silakan ganti password melalui dashboard setelah berhasil login.");
  return lines.join("\n");
}

export function clientHandoffWhatsApp(phone: string | undefined, message: string) {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  if (!/^\d{9,15}$/.test(digits)) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
