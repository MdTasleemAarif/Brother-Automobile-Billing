"use client";

import { createContext, useContext, useTransition } from "react";
import type { ComponentProps, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BusyContent } from "@/components/BusyContent";
import { LoadingOverlay } from "@/components/LoadingOverlay";

const PendingFormContext = createContext(false);

export function NavigationForm({
  action,
  className,
  children,
}: {
  action: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <PendingFormContext.Provider value={pending}>
      <form
        action={action}
        className={className}
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          const url = new URL(action, window.location.origin);
          const params = new URLSearchParams();
          new FormData(event.currentTarget).forEach((value, name) => {
            if (typeof value === "string") params.append(name, value);
          });
          url.search = params.toString();
          startTransition(() => router.push(`${url.pathname}${url.search}`, { scroll: false }));
        }}
      >
        {children}
      </form>
      <LoadingOverlay active={pending} title="Loading earnings report" />
    </PendingFormContext.Provider>
  );
}

export function NavigationSubmitButton({ children, className, disabled, ...props }: ComponentProps<"button">) {
  const pending = useContext(PendingFormContext);
  return (
    <button {...props} type="submit" disabled={disabled || pending} aria-busy={pending} className={`relative ${className || ""}`}>
      <BusyContent pending={pending} label="Loading report">{children}</BusyContent>
    </button>
  );
}
