import "server-only";

import { randomInt } from "node:crypto";
import { MIN_PASSWORD_LENGTH } from "@/lib/passwordPolicy";

// Omit easily confused letters and digits when accounts are shared by chat.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateAccountPassword(): string {
  for (;;) {
    const password = Array.from({ length: MIN_PASSWORD_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    if (/[a-z]/.test(password) && /[2-9]/.test(password)) return password;
  }
}
