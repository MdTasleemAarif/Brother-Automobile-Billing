import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getBillPdfFilename } from "./billPdfFilename.ts";

describe("bill PDF download filenames", () => {
  it("uses the invoice sequence before the vehicle number", () => {
    assert.equal(
      getBillPdfFilename({ documentType: "TAX_INVOICE", documentNumber: "INV-2026-0017", vehicleNo: "AP04BV7560" }),
      "Tax_Invoice_0017_AP04BV7560.pdf"
    );
  });

  it("uses the same format for estimates and proforma invoices", () => {
    assert.equal(
      getBillPdfFilename({ documentType: "ESTIMATE", documentNumber: "EST-2026-0021", vehicleNo: "AP04BV7560" }),
      "Estimate_0021_AP04BV7560.pdf"
    );
    assert.equal(
      getBillPdfFilename({ documentType: "PROFORMA", documentNumber: "PI-2026-0020", vehicleNo: "AP04BV7560" }),
      "Proforma_Invoice_0020_AP04BV7560.pdf"
    );
  });

  it("preserves leading zeros and manually entered document numbers", () => {
    assert.equal(
      getBillPdfFilename({ documentType: "TAX_INVOICE", documentNumber: "0017", vehicleNo: "AP 04 BV 7560" }),
      "Tax_Invoice_0017_AP04BV7560.pdf"
    );
    assert.equal(
      getBillPdfFilename({ documentType: "TAX_INVOICE", documentNumber: "CUSTOM/2026/17", vehicleNo: "AP04BV7560" }),
      "Tax_Invoice_CUSTOM_2026_17_AP04BV7560.pdf"
    );
  });

  it("provides a readable fallback for legacy bills without a number", () => {
    assert.equal(
      getBillPdfFilename({ documentType: "ESTIMATE", documentNumber: null, vehicleNo: "AP04BV7560" }),
      "Estimate_Unnumbered_AP04BV7560.pdf"
    );
  });

  it("removes quotes, paths and control characters from header values", () => {
    const filename = getBillPdfFilename({
      documentType: "TAX_INVOICE", documentNumber: 'INV/17"\r\nInjected', vehicleNo: "../AP04\\BV7560",
    });
    assert.equal(filename, "Tax_Invoice_INV_17_Injected_AP04_BV7560.pdf");
    assert.ok(!/["\r\n\\/]/.test(filename));
  });
});
