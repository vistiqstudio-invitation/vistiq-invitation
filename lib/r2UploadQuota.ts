import "server-only";
import { getR2StorageUsage } from "@/lib/r2Stats";

export const DEFAULT_R2_UPLOAD_LIMIT_BYTES = 7_000_000_000;

// Advisory bucket-level guard, not an account-wide billing cap or reservation.
export function checkProjectedUsage(current: number, incoming: number, limit: number) {
  if (![current, incoming, limit].every(Number.isSafeInteger) || current < 0 || incoming <= 0 || limit <= 0) {
    throw new Error("Invalid quota measurement");
  }
  return current <= limit && incoming <= limit - current;
}

export async function checkR2UploadQuota(incoming: number) {
  const limit = Number(process.env.R2_UPLOAD_LIMIT_BYTES ?? DEFAULT_R2_UPLOAD_LIMIT_BYTES);
  const usage = await getR2StorageUsage();
  return checkProjectedUsage(usage.bytes, incoming, limit);
}
