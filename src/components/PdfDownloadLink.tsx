"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { BusyContent } from "@/components/BusyContent";
import { LoadingOverlay } from "@/components/LoadingOverlay";
import { readPdfDownload } from "@/lib/pdf/pdfDownload";

export function PdfDownloadLink({
  href,
  children,
  className,
  ...props
}: Omit<ComponentProps<"a">, "onClick"> & { href: string }) {
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  async function downloadPdf() {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    controller.current = new AbortController();
    try {
      const response = await fetch(href, {
        credentials: "same-origin",
        signal: controller.current.signal,
      });
      const { blob, filename } = await readPdfDownload(response);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Give mobile browsers time to start reading the downloaded blob.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        alert(error instanceof Error ? error.message : "Unable to download PDF.");
      }
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return (
    <>
      <a
        {...props}
        href={href}
        download
        aria-busy={loading}
        aria-disabled={loading}
        className={`relative ${className || ""}`}
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          void downloadPdf();
        }}
      >
        <BusyContent pending={loading} label="Preparing PDF">{children}</BusyContent>
      </a>
      <LoadingOverlay active={loading} title="Preparing PDF download" />
    </>
  );
}
