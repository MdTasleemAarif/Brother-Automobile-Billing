"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { BusyContent } from "@/components/BusyContent";

function LinkFeedback({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <BusyContent pending={pending} label="Loading page">{children}</BusyContent>
  );
}

export function NavigationLink({ children, className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props} className={`relative ${className || ""}`}>
      <LinkFeedback>{children}</LinkFeedback>
    </Link>
  );
}
