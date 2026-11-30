import type { ReactNode } from "react";
import type { InvitationData } from "@/types/invitation";
import type { AqiqahInvitationData } from "@/types/aqiqah";
import type { KhitanInvitationData } from "@/types/khitan";
import type { BirthdayInvitationData } from "@/types/birthday";
import InvitationPreloader from "./InvitationPreloader";
import { invitationPreloadData } from "@/lib/invitationPreload";
import styles from "./WeddingThemeSafeArea.module.css";

type InvitationFrameData =
  | InvitationData
  | AqiqahInvitationData
  | KhitanInvitationData
  | BirthdayInvitationData;

function personName(person: { name: string; nickname?: string | null }) {
  return person.nickname || person.name;
}

function frameTitle(invitation?: InvitationFrameData) {
  if (!invitation) return "";

  if (invitation.category === "wedding") {
    return [personName(invitation.bride), personName(invitation.groom)]
      .filter(Boolean)
      .join(" & ");
  }

  return invitation.category === "aqiqah"
    ? invitation.baby.name
    : invitation.child.name;
}

function frameEyebrow(invitation?: InvitationFrameData) {
  if (!invitation) return "The Wedding of";
  if (invitation.category === "wedding") return "The Wedding of";
  if (invitation.category === "aqiqah") return "Aqiqah";
  if (invitation.category === "khitan") return "Khitan";
  return "Birthday Celebration";
}

function frameDate(invitation?: InvitationFrameData) {
  if (!invitation) return "";

  if (invitation.category === "wedding") {
    return invitation.coverEvent?.date || invitation.events[0]?.date || "";
  }

  if (invitation.category === "aqiqah") {
    return invitation.event?.date || invitation.baby.birthDate || "";
  }

  return invitation.event?.date || invitation.child.birthDate || "";
}

function isLavenderMotionTheme(theme: string) {
  return [
    "lavender-garden-motion",
    "3d-montion-2",
    "3d-motion-2",
    "premium-3d-motion",
  ].includes(theme);
}

function isNoPhotoTheme(theme: string) {
  return (theme === "ivory-botanica" || theme === "flower-1");
}

function frameImage(invitation: InvitationFrameData | undefined, theme: string) {
  if (isNoPhotoTheme(theme)) return null;

  if (isLavenderMotionTheme(theme) && invitation?.category === "wedding") {
    const bridePhoto = invitation.bride.photo?.split("#", 1)[0];
    if (bridePhoto) return bridePhoto;
  }

  const configured = invitation?.coverImage?.split("#", 1)[0];
  if (theme === "royal-emerald-aqiqah" && invitation?.category === "aqiqah") {
    return "/themes/royal-emerald-aqiqah/01_crescent_moon_emerald.webp";
  }
  if (["little-moon-aqiqah", "blush-floral-aqiqah"].includes(theme) && invitation?.category === "aqiqah") {
    return `/themes/${theme}/01_crescent_moon.webp`;
  }
  if (theme === "little-safari-party" && invitation?.category === "birthday") {
    return configured || invitation.child.photo || invitation.gallery[0] || "/photos/little-safari-party/01_safari_animals.webp";
  }
  if (theme === "little-astronaut-party" && invitation?.category === "birthday") {
    return configured || invitation.child.photo || invitation.gallery[0] || "/photos/little-astronaut-party/01_astronaut_boy.webp";
  }
  if (theme === "pink-butterfly-bow-party" && invitation?.category === "birthday") {
    return configured || invitation.child.photo || invitation.gallery[0] || "/photos/pink-butterfly-bow-party/01_butterfly_bow_main.webp";
  }
  if (theme === "dino-adventure-party" && invitation?.category === "birthday") {
    return configured || invitation.child.photo || invitation.gallery[0] || "/photos/dino-adventure-party/01_dino_group.webp";
  }
  if (theme === "rainbow-melon-party" && invitation?.category === "birthday") {
    return configured || invitation.child.photo || invitation.gallery[0] || "/photos/rainbow-melon-party/01_melon_party_mascot.webp";
  }
  return configured || "/themes/luxury-gold/cover.webp";
}

export default function WeddingThemeSafeArea({
  theme,
  invitation,
  children,
}: {
  theme: string;
  invitation?: InvitationFrameData;
  children: ReactNode;
}) {
  const title = frameTitle(invitation);
  const date = frameDate(invitation);
  const lavenderMotion = isLavenderMotionTheme(theme);
  const noPhoto = isNoPhotoTheme(theme);
  const backdropImage = frameImage(invitation, theme);
  const weddingInvitation = invitation?.category === "wedding" ? invitation : null;

  const content = theme === "flower-1" ? children : (
    <div className={styles.root} data-wedding-theme={theme}>
      <div className={styles.desktopBackdrop} aria-hidden="true">
        {lavenderMotion && weddingInvitation ? (
          <div className={styles.desktopBackdropPortraitPair}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={`${styles.desktopBackdropPortrait} ${styles.desktopBackdropPortraitBride}`}
              src={weddingInvitation.bride.photo || "/themes/premium-3d-motion-2/naya-farhan-bride.jpg"}
              alt=""
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={`${styles.desktopBackdropPortrait} ${styles.desktopBackdropPortraitGroom}`}
              src={weddingInvitation.groom.photo || "/themes/premium-3d-motion-2/naya-farhan-groom.jpg"}
              alt=""
            />
          </div>
        ) : noPhoto ? (
          <div className={styles.desktopBackdropNoPhoto} />
        ) : backdropImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={backdropImage} alt="" />
        ) : (
          <div className={styles.desktopBackdropNoPhoto} />
        )}
        {lavenderMotion && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={`${styles.desktopBackdropFloral} ${styles.desktopBackdropFloralLeft}`}
              src="/themes/premium-3d-motion-2/Garden-02-Couple-1.png.webp"
              alt=""
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={`${styles.desktopBackdropFloral} ${styles.desktopBackdropFloralRight}`}
              src="/themes/premium-3d-motion-2/Garden-02-Couple-2.png.webp"
              alt=""
            />
          </>
        )}
        <div className={styles.desktopBackdropShade} />
        {title && (
          <div className={styles.desktopBackdropCopy}>
            <p>{frameEyebrow(invitation)}</p>
            <h1>{title}</h1>
            {date && <span>{date}</span>}
          </div>
        )}
      </div>
      <div className={styles.stage}>{children}</div>
    </div>
  );

  if (!invitation) return content;

  // Libra & Widy requested the invitation cover to be shown immediately.
  // Keep the normal cover/open flow; only bypass the asset preloader for this slug.
  if (invitation.slug === "libra-widy") return content;

  return (
    <InvitationPreloader key={`${theme}:${invitation.id}:${invitation.slug}`} {...invitationPreloadData(invitation, theme)}>
      {content}
    </InvitationPreloader>
  );
}
