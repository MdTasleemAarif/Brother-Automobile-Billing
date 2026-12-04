"use client";

import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useDelayedPending } from "@/components/useDelayedPending";

export function BusyContent({
  pending,
  children,
  label = "Loading...",
}: {
  pending: boolean;
  children: ReactNode;
  label?: string;
}) {
  const visible = useDelayedPending(pending);
  return (
    <>
      <span className={`contents ${visible ? "invisible" : ""}`}>{children}</span>
      {visible && (
        <span className="pointer-events-none absolute inset-0 inline-flex items-center justify-center" role="status">
          <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <span className="sr-only">{label}</span>
        </span>
      )}
    </>
  );
}
