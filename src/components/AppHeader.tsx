"use client";

import { NavigationLink as Link } from "@/components/NavigationLink";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BusyContent } from "@/components/BusyContent";
import { LoadingOverlay } from "@/components/LoadingOverlay";
import { BRAND_ASSETS } from "@/lib/brandAssets";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/quotation", label: "Quotation" },
  { href: "/earnings", label: "Earnings" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const busy = isLoggingOut || isNavigating;

  if (pathname === "/login") return null;

  const logout = async () => {
    if (busy) return;
    setIsLoggingOut(true);

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Unable to log out. Please try again.");
      startNavigation(() => {
        router.replace("/login");
        router.refresh();
      });
    } catch {
      alert("Unable to log out. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#87d8d8] bg-[#fffaf0]/95 backdrop-blur">
      <LoadingOverlay active={busy} title="Logging out" />
      <div className="mx-auto max-w-7xl px-2 sm:px-4">
        <div className="flex min-h-14 items-center gap-1.5 py-2 sm:h-16 sm:gap-3 sm:py-0">
          <Link href="/" className="flex min-w-0 shrink items-center gap-1.5 sm:gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-[#87d8d8] sm:h-10 sm:w-10">
              <Image
                src={BRAND_ASSETS.loginProfile}
                alt="INDIAN CAR CARE"
                width={40}
                height={40}
                className="h-full w-full object-contain"
                priority
              />
            </span>
            <span className="min-w-0 max-w-[74px] sm:max-w-none">
              <span className="block truncate text-[10px] font-extrabold tracking-tight text-[#082342] sm:text-[15px]">
                INDIAN CAR CARE
              </span>
              <span className="block truncate text-[8px] font-semibold uppercase tracking-[0.08em] text-[#0f9fa6] sm:text-[11px] sm:tracking-[0.18em]">
                Garage E-Billing
              </span>
            </span>
          </Link>

          <nav className="ml-auto shrink-0">
            <div className="flex items-center justify-end gap-0.5 sm:gap-1">
              {navItems.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-md px-1.5 py-1.5 text-[10px] font-bold transition sm:rounded-lg sm:px-3 sm:py-2 sm:text-sm ${
                      active
                        ? "bg-[#d9f3f2] text-[#082342] ring-1 ring-[#87d8d8]"
                        : "text-[#35526f] hover:bg-[#fff0d2] hover:text-[#082342]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>

          <Link
            href="/bills/new"
            className="shrink-0 rounded-md bg-[#f7c948] px-2 py-1.5 text-[10px] font-extrabold text-[#082342] shadow-sm transition hover:bg-[#f47d61] hover:text-white sm:rounded-lg sm:px-4 sm:py-2 sm:text-sm"
          >
            + New Bill
          </Link>

          <button
            type="button"
            onClick={logout}
            disabled={busy}
            aria-busy={busy}
            className="relative shrink-0 rounded-md border border-[#f47d61]/50 bg-white px-1.5 py-1.5 text-[9px] font-extrabold text-[#a33f2f] shadow-sm transition hover:bg-[#fff0eb] disabled:opacity-60 sm:rounded-lg sm:px-3 sm:py-2 sm:text-sm"
          >
            <BusyContent pending={busy} label="Logging out">Logout</BusyContent>
          </button>
        </div>
      </div>
    </header>
  );
}
