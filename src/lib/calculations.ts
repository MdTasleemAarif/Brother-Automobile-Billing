import type { PartRow, ServiceRow, DocumentType } from "./types";

export function usesLegacyPayableAmount(docType: DocumentType, pricingMode?: string | null) {
  return docType === "ESTIMATE" && pricingMode !== "UNIT_PRICE";
}

/** Issued estimates retain their original adjusted rate; new estimates use unit price. */
export function getPartTaxable(
  part: PartRow,
  docType: DocumentType,
  pricingMode?: string | null
): number {
  if (usesLegacyPayableAmount(docType, pricingMode)) {
    return part.payableAmount * part.quantity;
  }
  return part.unitPrice * part.quantity;
}

export function getServiceTaxable(
  service: ServiceRow,
  docType: DocumentType,
  pricingMode?: string | null
): number {
  if (usesLegacyPayableAmount(docType, pricingMode)) {
    return service.payableAmount * service.quantity;
  }
  return service.unitPrice * service.quantity;
}

export function getTaxableUnitFromMrp(
  mrpTotal: number,
  quantity: number,
  gstRate: number
): number {
  const safeQuantity = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
  const safeGstRate = Number.isFinite(gstRate) ? gstRate : 0;
  const gstMultiplier = 1 + safeGstRate / 100;

  if (!Number.isFinite(mrpTotal) || mrpTotal <= 0 || gstMultiplier <= 0) {
    return 0;
  }

  return mrpTotal / safeQuantity / gstMultiplier;
}

/** Row total including GST */
export function getRowTotal(taxable: number, gstRate: number): number {
  return taxable * (1 + gstRate / 100);
}

export interface SectionTotals {
  taxable: number;
  gst: number;
  total: number;
}

export function calcPartsTotals(
  parts: PartRow[],
  docType: DocumentType,
  pricingMode?: string | null
): SectionTotals {
  const taxable = parts.reduce(
    (sum, p) => sum + getPartTaxable(p, docType, pricingMode),
    0
  );
  const gst = parts.reduce(
    (sum, p) => sum + getPartTaxable(p, docType, pricingMode) * (p.gstRate / 100),
    0
  );
  return { taxable, gst, total: taxable + gst };
}

export function calcServicesTotals(
  services: ServiceRow[],
  docType: DocumentType,
  pricingMode?: string | null
): SectionTotals {
  const taxable = services.reduce(
    (sum, s) => sum + getServiceTaxable(s, docType, pricingMode),
    0
  );
  const gst = services.reduce(
    (sum, s) => sum + getServiceTaxable(s, docType, pricingMode) * (s.gstRate / 100),
    0
  );
  return { taxable, gst, total: taxable + gst };
}

export interface GrandTotals {
  partsTaxable: number;
  labourTaxable: number;
  totalTaxable: number;
  cgst: number;
  sgst: number;
  totalGst: number;
  grandTotal: number;
  roundOff: number;
}

export function calcGrandTotals(
  parts: PartRow[],
  services: ServiceRow[],
  docType: DocumentType,
  gstRate: number,
  pricingMode?: string | null
): GrandTotals {
  const partsTotals = calcPartsTotals(parts, docType, pricingMode);
  const servicesTotals = calcServicesTotals(services, docType, pricingMode);
  const totalTaxable = partsTotals.taxable + servicesTotals.taxable;
  const cgst = totalTaxable * (gstRate / 2 / 100);
  const sgst = cgst;
  const totalGst = cgst + sgst;
  const grandTotal = totalTaxable + totalGst;
  const roundOff = Math.round(grandTotal);
  return {
    partsTaxable: partsTotals.taxable,
    labourTaxable: servicesTotals.taxable,
    totalTaxable,
    cgst,
    sgst,
    totalGst,
    grandTotal,
    roundOff,
  };
}

export const fmt = (n: number) =>
  n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtRound = (n: number) =>
  Math.round(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
