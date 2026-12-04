type BillFilenameDetails = {
  documentType: string;
  documentNumber: string | null;
  vehicleNo: string;
};

function filenamePart(value: string, fallback: string) {
  return (
    value
      .trim()
      .replace(/[^A-Za-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || fallback
  );
}

export function getBillPdfFilename(bill: BillFilenameDetails) {
  const label =
    bill.documentType === "ESTIMATE"
      ? "Estimate"
      : bill.documentType === "PROFORMA"
      ? "Proforma_Invoice"
      : "Tax_Invoice";
  const documentNumber = (bill.documentNumber || "").trim();
  const generatedNumber = /^(?:EST|PI|INV)-\d{4}-(\d+)$/i.exec(documentNumber);
  const number = filenamePart(generatedNumber?.[1] || documentNumber, "Unnumbered");
  const vehicle = filenamePart(bill.vehicleNo.replace(/\s+/g, ""), "Vehicle");

  return `${label}_${number}_${vehicle}.pdf`;
}
