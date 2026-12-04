"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BusyContent } from "@/components/BusyContent";
import { LoadingOverlay } from "@/components/LoadingOverlay";

export function DeleteButton({ billId }: { billId: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const busy = deleting || isNavigating;

  const handleDelete = async () => {
    if (busy) return;
    if (!confirm("Delete this bill? This cannot be undone.")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/bills/${billId}`, { method: "DELETE" });
      if (res.ok) {
        startNavigation(() => router.push("/"));
      } else {
        const data = await res.json().catch(() => null);
        alert(data?.error || "Failed to delete bill");
      }
    } catch {
      alert("Failed to delete bill");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <button
        onClick={handleDelete}
        disabled={busy}
        aria-busy={busy}
        className="relative rounded-lg border border-[#f47d61]/50 bg-[#ffe1d8] px-4 py-2 text-sm font-extrabold text-[#9d351f] transition hover:bg-[#f47d61] hover:text-white disabled:opacity-50"
      >
        <BusyContent pending={busy} label="Deleting bill">Delete</BusyContent>
      </button>
      <LoadingOverlay active={busy} title="Deleting bill" />
    </>
  );
}
