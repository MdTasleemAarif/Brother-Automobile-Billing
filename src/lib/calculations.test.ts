import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calcGrandTotals,
  calcPartsTotals,
  calcServicesTotals,
  getPartTaxable,
  getServiceTaxable,
  getTaxableUnitFromMrp,
  usesLegacyPayableAmount,
} from "./calculations.ts";
import type { PartRow, ServiceRow } from "./types";

const part: PartRow = {
  serialNo: 1, name: "Part", description: "Part", hsnSac: "87081090",
  gstRate: 18, quantity: 2, unitPrice: 1000, payableAmount: 900,
};
const service: ServiceRow = {
  serialNo: 2, name: "Repair", description: "Denting", hsnSac: "998714",
  gstRate: 18, quantity: 1, unitPrice: 500, payableAmount: 450,
};

describe("single-price estimates and issued-bill compatibility", () => {
  it("uses only Unit Price for new estimate parts and services", () => {
    assert.equal(getPartTaxable(part, "ESTIMATE", "UNIT_PRICE"), 2000);
    assert.equal(getServiceTaxable(service, "ESTIMATE", "UNIT_PRICE"), 500);
    assert.equal(usesLegacyPayableAmount("ESTIMATE", "UNIT_PRICE"), false);
  });

  it("preserves adjusted prices for already-issued estimates", () => {
    for (const mode of [undefined, "LEGACY_PAYABLE"]) {
      assert.equal(getPartTaxable(part, "ESTIMATE", mode), 1800);
      assert.equal(getServiceTaxable(service, "ESTIMATE", mode), 450);
      assert.equal(calcGrandTotals([part], [service], "ESTIMATE", 18, mode).grandTotal, 2655);
    }
  });

  it("calculates new estimates consistently with proforma and tax invoices", () => {
    for (const type of ["ESTIMATE", "PROFORMA", "TAX_INVOICE"] as const) {
      const totals = calcGrandTotals([part], [service], type, 18, "UNIT_PRICE");
      assert.equal(totals.partsTaxable, 2000);
      assert.equal(totals.labourTaxable, 500);
      assert.equal(totals.totalGst, 450);
      assert.equal(totals.grandTotal, 2950);
    }
  });

  it("does not change final invoice totals when their pricing flag is legacy", () => {
    for (const type of ["PROFORMA", "TAX_INVOICE"] as const) {
      assert.equal(calcGrandTotals([part], [service], type, 18, "LEGACY_PAYABLE").grandTotal, 2950);
    }
  });

  it("uses the same prices in section totals and the grand total", () => {
    assert.deepEqual(calcPartsTotals([part], "ESTIMATE", "UNIT_PRICE"), {
      taxable: 2000, gst: 360, total: 2360,
    });
    assert.deepEqual(calcServicesTotals([service], "ESTIMATE", "UNIT_PRICE"), {
      taxable: 500, gst: 90, total: 590,
    });
  });

  it("keeps zero-priced new rows at zero even if a stale payable value exists", () => {
    assert.equal(getPartTaxable({ ...part, unitPrice: 0 }, "ESTIMATE", "UNIT_PRICE"), 0);
    assert.equal(getServiceTaxable({ ...service, unitPrice: 0 }, "ESTIMATE", "UNIT_PRICE"), 0);
  });

  it("still derives the correct unit price and GST from the MRP total", () => {
    const unitPrice = getTaxableUnitFromMrp(1180, 2, 18);
    const totals = calcPartsTotals([{ ...part, unitPrice, payableAmount: 0 }], "ESTIMATE", "UNIT_PRICE");
    assert.ok(Math.abs(unitPrice - 500) < 1e-8);
    assert.ok(Math.abs(totals.total - 1180) < 1e-8);
  });
});
