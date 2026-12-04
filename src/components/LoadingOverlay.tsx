"use client";

import { createPortal } from "react-dom";
import { LoadingUi } from "@/components/LoadingUi";
import styles from "./LoadingUi.module.css";
import { useDelayedPending } from "@/components/useDelayedPending";

export function LoadingOverlay({ active, title }: { active: boolean; title: string }) {
  const visible = useDelayedPending(active);
  if (!visible) return null;

  return createPortal(
    <div
      className={styles.overlay}
      data-loading-overlay
      data-html2canvas-ignore="true"
      onClickCapture={(event) => event.stopPropagation()}
    >
      <LoadingUi variant="page" title={title} />
    </div>,
    document.body
  );
}
