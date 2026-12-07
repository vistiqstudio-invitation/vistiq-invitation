import Image from "next/image";
import type { ThemeMeta } from "@/lib/theme";
import { getThemeCardPreviewImage, getThemeCoverImage } from "@/lib/themeCoverImages";
import styles from "./ThemeCatalogPreview.module.css";

/** Catalog artwork is separate from the invitation's portrait cover image. */
export default function ThemeCatalogPreview({ theme, demoPath }: { theme: ThemeMeta; demoPath: string }) {
  const card = getThemeCardPreviewImage(theme.key, demoPath);
  const cover = getThemeCoverImage(theme.key, demoPath);
  return <div className={styles.preview} role="img" aria-label={`Preview katalog tema ${theme.label}`} style={{ background: `linear-gradient(145deg, ${theme.swatch[0]}, ${theme.swatch[1]})` }}>
    {card ? <Image src={card} alt="" fill sizes="(max-width: 640px) 50vw, (max-width: 1040px) 33vw, 340px" className={styles.artwork} /> : <>
      <span className={styles.title}>{theme.label}</span>
      {[styles.front, styles.back].map((position, index) => <div key={index} className={`${styles.phone} ${position}`} aria-hidden="true">
        <div className={styles.screen}>{cover ? <Image src={cover} alt="" fill sizes="(max-width: 640px) 20vw, 140px" className={styles.cover} /> : <span>{theme.label}</span>}</div>
      </div>)}
    </>}
  </div>;
}
