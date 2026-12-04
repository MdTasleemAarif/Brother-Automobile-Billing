"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DOC_LABELS, DOC_NUM_LABELS, DocumentType } from "@/lib/types";
import { BusyContent } from "@/components/BusyContent";
import { LoadingOverlay } from "@/components/LoadingOverlay";

export function ConvertButton({
  billId,
  targetType,
  mode = "create",
  disabled = false,
}: {
  billId: string;
  targetType: DocumentType;
  mode?: "create" | "update";
  disabled?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const busy = loading || isNavigating;

  const handleConvert = async () => {
    if (busy || disabled) return;
    setLoading(true);
    try {
      let documentNumber = "";
      let documentNumberAuto = true;

      if (mode === "create") {
        const numberRes = await fetch(`/api/document-number?type=${targetType}`);
        const numberData = await numberRes.json();
        if (!numberRes.ok) {
          throw new Error(numberData.error || "Failed to generate document number");
        }

        const promptedNumber = prompt(
          `${DOC_NUM_LABELS[targetType]} for ${DOC_LABELS[targetType]}`,
          numberData.documentNumber
        );

        if (promptedNumber === null) {
          return;
        }

        if (!promptedNumber.trim()) {
          alert("Document number is required.");
          return;
        }

        documentNumber = promptedNumber;
        documentNumberAuto = promptedNumber.trim() === numberData.documentNumber;
      } else if (
        !confirm(`Update existing ${DOC_LABELS[targetType]} from this document?`)
      ) {
        return;
      }

      const res = await fetch(`/api/bills/${billId}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          documentNumber,
          documentNumberAuto,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to convert document");
      }

      startNavigation(() => {
        router.push(`/bills/${data.id}`);
        router.refresh();
      });
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to convert document");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={handleConvert}
        disabled={busy || disabled}
        aria-busy={busy}
        title={disabled ? "No changes to update" : undefined}
        className="relative rounded-lg bg-[#f7c948] px-5 py-2 text-sm font-extrabold text-[#082342] transition hover:bg-[#f47d61] hover:text-white disabled:cursor-not-allowed disabled:bg-[#e9dec5] disabled:text-[#6d7f91]"
      >
        <BusyContent pending={busy} label={mode === "create" ? "Creating document" : "Updating document"}>
          {mode === "create" ? "Create" : "Update"} {DOC_LABELS[targetType]}
        </BusyContent>
      </button>
      <LoadingOverlay active={busy} title={mode === "create" ? "Creating document" : "Updating document"} />
    </>
  );
}
