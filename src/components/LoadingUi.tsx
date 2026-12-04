import Image from "next/image";
import { BRAND_ASSETS } from "@/lib/brandAssets";
import styles from "./LoadingUi.module.css";

export function LoadingUi({
  variant = "panel",
  title = "Loading billing workspace",
}: {
  variant?: "page" | "panel";
  title?: string;
}) {
  return (
    <section
      className={`${styles.screen} ${variant === "page" ? styles.page : styles.panel}`}
      role="status"
      aria-live="polite"
      aria-label={title}
      data-loading-ui
    >
      <div className={styles.logoOrbitLoader} aria-hidden="true">
        <div className={styles.ringTrack} />
        <div className={styles.ringArc} />
        <div className={styles.innerGlow} />
        <Image
          className={styles.loaderLogo}
          src={BRAND_ASSETS.loader}
          alt=""
          width={123}
          height={123}
          priority
        />
      </div>
      <span className="sr-only">{title}</span>
    </section>
  );
}
