"use client";

import LittleMoonAqiqah from "@/themes/little-moon-aqiqah/LittleMoonAqiqah";
import type { AqiqahInvitationData } from "@/types/aqiqah";

export default function RoyalEmeraldAqiqah({ invitation }: { invitation: AqiqahInvitationData }) {
  return <LittleMoonAqiqah invitation={invitation} appearance="royal" />;
}
