"use client";

import { NavigationLink as Link } from "@/components/NavigationLink";
import { ChevronLeft, ChevronRight, LoaderCircle, Search, X } from "lucide-react";
import { BusyContent } from "@/components/BusyContent";
import { PdfDownloadLink } from "@/components/PdfDownloadLink";
import { DOC_LABELS } from "@/lib/types";
import { WhatsAppShareButton } from "@/components/WhatsAppShareButton";
import { useBillList } from "@/components/useBillList";
import {
  getBillPageItems,
  type BillListSnapshot,
} from "@/lib/billList";

const TYPE_BADGE: Record<string, string> = {
  ESTIMATE: "border-[#f7c948]/70 bg-[#fff2c4] text-[#7a4a00]",
  PROFORMA: "border-[#87d8d8] bg-[#d9f3f2] text-[#087d86]",
  TAX_INVOICE: "border-[#f47d61]/60 bg-[#ffe1d8] text-[#9d351f]",
};

const FILTERS = [
  { label: "All", value: "ALL" },
  { label: "Estimate", value: "ESTIMATE" },
  { label: "Proforma", value: "PROFORMA" },
  { label: "Tax Invoice", value: "TAX_INVOICE" },
] as const;

export function BillsTable({ initialSnapshot }: { initialSnapshot: BillListSnapshot }) {
  const {
    currentPage, query, isPending, error, requested,
    selectType, search, clearSearch, filterVehicle, navigate, retry,
  } = useBillList(initialSnapshot);
  const { bills, typeFilter, query: searchQuery, pagination } = currentPage;
  const pageItems = getBillPageItems(pagination.page, pagination.totalPages);
  const canChangePage = !isPending && query.trim() === searchQuery;

  const pageButton =
    "relative inline-flex h-10 min-w-8 items-center justify-center rounded-md border px-2 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f9fa6]";

  return (
    <section className="space-y-4" aria-busy={isPending}>
      <div className="rounded-lg border border-[#87d8d8] bg-[#fffaf0] p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Document type">
            {FILTERS.map((filter) => {
              const active = typeFilter === filter.value;
              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => selectType(filter.value)}
                  aria-label={filter.label}
                  aria-pressed={active}
                  className={`relative rounded-full border px-4 py-2 text-sm font-black transition ${
                    active
                      ? "border-[#0f9fa6] bg-[#0f9fa6] text-white shadow-sm"
                      : "border-[#87d8d8] bg-white/80 text-[#082342] hover:bg-[#d9f3f2]"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          <form
            className="relative min-w-0 lg:w-[380px]"
            onSubmit={(event) => {
              event.preventDefault();
              void navigate(query, requested.typeFilter, 1, true);
            }}
          >
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black text-[#0f9fa6]">
              {isPending ? (
                <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Search size={16} aria-hidden="true" />
              )}
            </span>
            <input
              type="text"
              aria-label="Search bills"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search vehicle, customer, invoice"
              className="w-full rounded-lg border border-[#87d8d8] bg-white py-2.5 pl-9 pr-10 text-sm font-medium text-[#082342] shadow-inner transition focus:border-[#0f9fa6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#b7eceb]"
            />
            {query && (
              <button
                type="button"
                onClick={clearSearch}
                title="Clear search"
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-sm font-black text-[#6d7f91] hover:bg-[#fff0d2] hover:text-[#082342]"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </form>
        </div>
        {searchQuery && (
          <p className="mt-2 pl-1 text-xs font-semibold text-[#35526f]" aria-live="polite">
            {pagination.totalCount} result{pagination.totalCount !== 1 ? "s" : ""} for &quot;{searchQuery}&quot;
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={retry} className="font-bold underline">Retry</button>
        </div>
      )}

      <span className="sr-only" role="status">{isPending ? "Loading bills..." : ""}</span>

      {bills.length === 0 ? (
        <div className="rounded-lg border border-[#87d8d8] bg-[#fffaf0] p-10 text-center text-sm font-semibold text-[#35526f] shadow-sm">
          No bills found for this filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#87d8d8] bg-[#fffaf0] shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#87d8d8] bg-[#d9f3f2]">
                  <th className="px-4 py-3 text-left text-xs font-black uppercase tracking-wide text-[#35526f]">
                    Document
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black uppercase tracking-wide text-[#35526f]">
                    Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black uppercase tracking-wide text-[#35526f]">
                    Customer
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black uppercase tracking-wide text-[#35526f]">
                    Vehicle
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black uppercase tracking-wide text-[#35526f]">
                    Date
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-black uppercase tracking-wide text-[#35526f]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => (
                  <tr
                    key={bill.id}
                    className="border-b border-[#d7eeee] bg-white/70 transition hover:bg-[#fff2c4]/60"
                  >
                    <td className="px-4 py-3">
                      <div className="font-black text-[#082342]">
                        {bill.documentNumber || "-"}
                      </div>
                      <div className="text-xs font-semibold text-[#6d7f91]">
                        {bill.serviceType || "-"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${
                          TYPE_BADGE[bill.documentType] || "border-[#87d8d8] bg-[#d9f3f2] text-[#082342]"
                        }`}
                      >
                        {DOC_LABELS[bill.documentType as keyof typeof DOC_LABELS] ||
                          bill.documentType}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#35526f]">
                      {bill.customerName}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        className="block text-left font-bold text-[#082342] hover:text-[#0f9fa6]"
                        onClick={() => filterVehicle(bill.vehicleNo)}
                        title="Filter by this vehicle number"
                      >
                        {bill.vehicleName}
                      </button>
                      <button
                        className="block text-left text-xs font-black text-[#0f9fa6] hover:underline"
                        onClick={() => filterVehicle(bill.vehicleNo)}
                        title="Filter by this vehicle number"
                      >
                        {bill.vehicleNo}
                      </button>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#6d7f91]">
                      {new Date(bill.date).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/bills/${bill.id}`}
                        className="font-black text-[#082342] hover:text-[#0f9fa6]"
                      >
                        View
                      </Link>
                      <PdfDownloadLink
                        href={`/api/bills/${bill.id}/pdf`}
                        download
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#ffd0d0] bg-white text-[#dc0000] shadow-sm transition hover:border-[#dc0000] hover:bg-[#fff1f1]"
                        title="Download PDF"
                        aria-label={`Download PDF for ${bill.documentNumber || bill.vehicleNo}`}
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 32 32"
                          className="h-7 w-7"
                          fill="none"
                        >
                          <path
                            d="M8 3.5h11l5 5V28H8z"
                            fill="white"
                            stroke="#111827"
                            strokeWidth="2.2"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M19 3.5v5h5"
                            fill="white"
                            stroke="#111827"
                            strokeWidth="2.2"
                            strokeLinejoin="round"
                          />
                          <rect x="4" y="12" width="15" height="8" rx="1.5" fill="#dc0000" />
                          <text
                            x="11.5"
                            y="17.7"
                            textAnchor="middle"
                            fontSize="5.4"
                            fontWeight="900"
                            fill="white"
                            fontFamily="Arial, sans-serif"
                          >
                            PDF
                          </text>
                          <path d="M22.5 14v8.5" stroke="#dc0000" strokeWidth="2.5" strokeLinecap="round" />
                          <path d="m18.5 19.5 4 4 4-4" fill="#dc0000" stroke="#dc0000" strokeWidth="1.6" strokeLinejoin="round" />
                        </svg>
                      </PdfDownloadLink>
                      <WhatsAppShareButton
                        billId={bill.id}
                        customerPhone={bill.customerPhone}
                        customerName={bill.customerName}
                        documentLabel={
                          DOC_LABELS[bill.documentType as keyof typeof DOC_LABELS] ||
                          bill.documentType
                        }
                        documentNumber={bill.documentNumber}
                        vehicleNo={bill.vehicleNo}
                        shareToken={bill.shareToken}
                      />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-lg border border-[#87d8d8] bg-white px-4 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="text-sm font-bold text-[#35526f]" aria-live="polite">
          Showing {pagination.start}-{pagination.end} of {pagination.totalCount}
        </p>
        <nav aria-label="Bill pagination" className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-1.5">
          <button
            type="button"
            onClick={() => navigate(searchQuery, typeFilter, pagination.page - 1)}
            disabled={!canChangePage || pagination.page === 1}
            title="Previous page"
            aria-label="Previous page"
            className={`${pageButton} order-2 gap-1 border-[#c9dada] bg-white px-3 text-[#35526f] enabled:hover:border-[#0f9fa6] enabled:hover:bg-[#d9f3f2] disabled:cursor-not-allowed disabled:opacity-50 sm:order-1`}
          >
            <BusyContent pending={isPending && requested.page === pagination.page - 1}>
              <ChevronLeft size={16} aria-hidden="true" />
              Previous
            </BusyContent>
          </button>
          <div className="order-1 col-span-2 flex flex-wrap items-center justify-center gap-1 sm:order-2 sm:gap-1.5">
            {pageItems.map((item) =>
              typeof item === "number" ? (
                <button
                  key={item}
                  type="button"
                  onClick={() => navigate(searchQuery, typeFilter, item)}
                  disabled={!canChangePage || item === pagination.page}
                  aria-label={`Page ${item}`}
                  aria-current={item === pagination.page ? "page" : undefined}
                  className={`${pageButton} ${
                    item === pagination.page
                      ? "border-[#0f9fa6] bg-[#0f9fa6] text-white disabled:cursor-default"
                      : "border-[#c9dada] bg-white text-[#082342] enabled:hover:border-[#0f9fa6] enabled:hover:bg-[#d9f3f2] disabled:cursor-not-allowed disabled:opacity-50"
                  }`}
                >
                  <BusyContent pending={isPending && requested.page === item && pagination.page !== item}>
                    {item}
                  </BusyContent>
                </button>
              ) : (
                <span key={item} aria-hidden="true" className="inline-flex h-10 w-5 items-center justify-center text-sm font-bold text-[#6d7f91]">
                  ...
                </span>
              )
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate(searchQuery, typeFilter, pagination.page + 1)}
            disabled={!canChangePage || pagination.page === pagination.totalPages}
            title="Next page"
            aria-label="Next page"
            className={`${pageButton} order-3 gap-1 border-[#c9dada] bg-white px-3 text-[#35526f] enabled:hover:border-[#0f9fa6] enabled:hover:bg-[#d9f3f2] disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <BusyContent pending={isPending && requested.page === pagination.page + 1}>
              Next
              <ChevronRight size={16} aria-hidden="true" />
            </BusyContent>
          </button>
        </nav>
      </div>
    </section>
  );
}
