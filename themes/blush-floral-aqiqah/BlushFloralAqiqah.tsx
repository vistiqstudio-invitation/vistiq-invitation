"use client";

import LittleMoonAqiqah from "@/themes/little-moon-aqiqah/LittleMoonAqiqah";
import type { AqiqahInvitationData } from "@/types/aqiqah";

// Share the proven data, gallery, RSVP and motion behavior while keeping this
// theme's assets, palette and composition in its own stylesheet and directory.
export default function BlushFloralAqiqah({ invitation }: { invitation: AqiqahInvitationData }) {
  return <LittleMoonAqiqah invitation={invitation} appearance="blush" />;
}
