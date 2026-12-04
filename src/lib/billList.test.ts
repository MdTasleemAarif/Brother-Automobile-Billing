import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BILL_PAGE_SIZE,
  buildBillListSnapshot,
  buildBillListHref,
  getBillListCacheKey,
  getBillListWhere,
  getBillPageItems,
  getBillPagination,
  parseBillListParams,
  type BillListFilters,
  type RankedBillListRow,
} from "./billList.ts";

describe("bill list filters", () => {
  it("defaults to all bills on page one", () => {
    assert.deepEqual(parseBillListParams({}), { typeFilter: "ALL", query: "", page: 1 });
  });

  it("keeps each document type and trims the search", () => {
    for (const type of ["ESTIMATE", "PROFORMA", "TAX_INVOICE"]) {
      assert.deepEqual(parseBillListParams({ type, q: " AP04BV7560 ", page: "2" }), {
        typeFilter: type,
        query: "AP04BV7560",
        page: 2,
      });
    }
  });

  it("rejects invalid, negative, fractional and unsafe page numbers", () => {
    for (const page of ["0", "-1", "1.5", "abc", "Infinity", "1e3", "9007199254740992"]) {
      assert.equal(parseBillListParams({ page }).page, 1);
    }
    assert.equal(parseBillListParams({ type: "UNKNOWN" }).typeFilter, "ALL");
  });

  it("handles repeated URL parameters consistently", () => {
    assert.deepEqual(
      parseBillListParams({ type: ["PROFORMA", "ESTIMATE"], page: ["3", "2"], q: ["Irfan", "other"] }),
      { typeFilter: "PROFORMA", query: "Irfan", page: 3 }
    );
  });

  it("applies the document filter and search to the same database query", () => {
    const where = getBillListWhere({ typeFilter: "TAX_INVOICE", query: "ap04" });
    assert.equal(where.documentType, "TAX_INVOICE");
    assert.deepEqual(where.OR, [
      { vehicleNo: { contains: "ap04", mode: "insensitive" } },
      { vehicleName: { contains: "ap04", mode: "insensitive" } },
      { customerName: { contains: "ap04", mode: "insensitive" } },
      { documentNumber: { contains: "ap04", mode: "insensitive" } },
    ]);
    assert.deepEqual(getBillListWhere({ typeFilter: "ALL", query: "" }), {});
  });

  it("treats SQL wildcard characters as literal search text", () => {
    const where = getBillListWhere({ typeFilter: "ALL", query: "INV_10%\\A" });
    assert.deepEqual(where.OR?.[0], {
      vehicleNo: { contains: "INV\\_10\\%\\\\A", mode: "insensitive" },
    });
  });

  it("preserves filters and search in pagination URLs", () => {
    const href = buildBillListHref({ typeFilter: "ESTIMATE", query: "R&R / 01", page: 3 });
    const url = new URL(href, "https://example.test");
    assert.deepEqual(parseBillListParams(Object.fromEntries(url.searchParams)), {
      typeFilter: "ESTIMATE", query: "R&R / 01", page: 3,
    });
    assert.equal(buildBillListHref({ typeFilter: "ALL", query: "", page: 1 }), "/");
  });
});

describe("instant bill filter snapshots", () => {
  const types = ["ESTIMATE", "PROFORMA", "TAX_INVOICE"];
  const ranks = new Map<string, number>();
  const rows: RankedBillListRow[] = Array.from({ length: 1148 }, (_, index) => {
    const documentType = types[index % types.length];
    const typeRank = (ranks.get(documentType) || 0) + 1;
    ranks.set(documentType, typeRank);
    return {
      id: `sample-${index}`, documentNumber: `DOC-${index}`, documentType,
      customerName: "Sample Customer", customerPhone: null,
      vehicleName: "Sample Vehicle", vehicleNo: `AP04BV${index}`,
      serviceType: null, date: "2026-12-04T00:00:00.000Z", shareToken: "sample",
      allRank: index + 1, typeRank, allCount: 1148,
      typeCount: documentType === "TAX_INVOICE" ? 382 : 383,
    };
  });
  const initialRows = rows.filter((row) => row.typeRank <= BILL_PAGE_SIZE);

  it("prepares all four filter pages without loading the complete register", () => {
    assert.equal(initialRows.length, 150);
    const snapshot = buildBillListSnapshot(initialRows, { typeFilter: "ALL", query: "", page: 1 }, true);
    assert.equal(snapshot.pages.length, 4);
    assert.equal(snapshot.page.bills.length, 50);
    assert.equal(snapshot.page.pagination.totalCount, 1148);
    for (const page of snapshot.pages) {
      assert.equal(page.bills.length, 50);
      if (page.typeFilter !== "ALL") assert.ok(page.bills.every((bill) => bill.documentType === page.typeFilter));
    }
    assert.equal(snapshot.pages.find((page) => page.typeFilter === "TAX_INVOICE")?.pagination.totalCount, 382);
  });

  it("keeps accurate 50-record pagination on a deep-linked page", () => {
    const boundedRows = rows.filter((row) => row.typeRank <= 50 || row.allRank > 1100);
    assert.ok(boundedRows.length <= 200);
    const snapshot = buildBillListSnapshot(boundedRows, { typeFilter: "ALL", query: "", page: 23 }, true);
    assert.equal(snapshot.page.bills.length, 48);
    assert.equal(snapshot.page.pagination.start, 1101);
    assert.equal(snapshot.page.bills[0].id, "sample-1100");
    assert.equal(snapshot.pages.length, 4);
  });

  it("returns only the requested page when tabs are already cached", () => {
    const selected = rows.filter((row) => row.allRank === 1 || (row.documentType === "PROFORMA" && (row.typeRank === 1 || (row.typeRank > 50 && row.typeRank <= 100))));
    const filters: BillListFilters = { typeFilter: "PROFORMA", query: "", page: 2 };
    const snapshot = buildBillListSnapshot(selected, filters, false);
    assert.equal(snapshot.pages.length, 0);
    assert.equal(snapshot.page.bills.length, 50);
    assert.equal(snapshot.page.pagination.totalCount, 383);
    assert.equal(snapshot.page.pagination.start, 51);
  });

  it("includes empty filter pages so clicking them does not need another request", () => {
    const snapshot = buildBillListSnapshot([], { typeFilter: "TAX_INVOICE", query: "missing", page: 1 }, true);
    assert.equal(snapshot.pages.length, 4);
    assert.ok(snapshot.pages.every((page) => page.bills.length === 0 && page.pagination.totalCount === 0));
    assert.equal(snapshot.page.typeFilter, "TAX_INVOICE");
    assert.equal(snapshot.page.query, "missing");
  });

  it("does not expose internal rank metadata in bill rows", () => {
    const snapshot = buildBillListSnapshot(initialRows, { typeFilter: "ALL", query: "", page: 1 }, true);
    assert.equal("allRank" in snapshot.page.bills[0], false);
    assert.equal("typeCount" in snapshot.page.bills[0], false);
  });

  it("keeps cached pages separate by search, document type and page number", () => {
    const base: BillListFilters = { typeFilter: "ALL", query: "AP04", page: 1 };
    const key = getBillListCacheKey(base);
    assert.equal(key, getBillListCacheKey({ ...base, query: " AP04 " }));
    assert.notEqual(key, getBillListCacheKey({ ...base, typeFilter: "ESTIMATE" }));
    assert.notEqual(key, getBillListCacheKey({ ...base, page: 2 }));
    assert.notEqual(key, getBillListCacheKey({ ...base, query: "AP05" }));
  });
});

describe("50-record bill pagination", () => {
  it("uses exactly 50 records per page", () => {
    assert.equal(BILL_PAGE_SIZE, 50);
    assert.deepEqual(getBillPagination(1148, 1), {
      page: 1, totalPages: 23, totalCount: 1148, skip: 0, start: 1, end: 50,
    });
    assert.deepEqual(getBillPagination(1148, 2), {
      page: 2, totalPages: 23, totalCount: 1148, skip: 50, start: 51, end: 100,
    });
    assert.deepEqual(getBillPagination(1148, 23), {
      page: 23, totalPages: 23, totalCount: 1148, skip: 1100, start: 1101, end: 1148,
    });
  });

  it("handles empty results and an exact page boundary", () => {
    assert.deepEqual(getBillPagination(0, 1), {
      page: 1, totalPages: 1, totalCount: 0, skip: 0, start: 0, end: 0,
    });
    assert.equal(getBillPagination(50, 1).totalPages, 1);
    assert.equal(getBillPagination(51, 2).start, 51);
    assert.equal(getBillPagination(51, 2).end, 51);
  });

  it("clamps stale pages after a filter change or deletion", () => {
    assert.equal(getBillPagination(46, 23).page, 1);
    assert.equal(getBillPagination(51, 999).page, 2);
    assert.equal(getBillPagination(0, 5).page, 1);
    assert.equal(getBillPagination(100, -1).page, 1);
  });

  it("matches the first, middle and last page controls", () => {
    assert.deepEqual(getBillPageItems(1, 23), [1, 2, 3, 4, 5, "end-gap", 23]);
    assert.deepEqual(getBillPageItems(12, 23), [1, "start-gap", 11, 12, 13, "end-gap", 23]);
    assert.deepEqual(getBillPageItems(23, 23), [1, "start-gap", 19, 20, 21, 22, 23]);
    assert.deepEqual(getBillPageItems(1, 1), [1]);
    assert.deepEqual(getBillPageItems(4, 7), [1, 2, 3, 4, 5, 6, 7]);
  });

  it("always includes the selected page without duplicate page numbers", () => {
    for (let total = 1; total <= 100; total++) {
      for (let page = 1; page <= total; page++) {
        const items = getBillPageItems(page, total);
        const numbers = items.filter((item) => typeof item === "number");
        assert.ok(items.length <= 7);
        assert.ok(numbers.includes(page));
        assert.equal(numbers[0], 1);
        assert.equal(numbers[numbers.length - 1], total);
        assert.equal(new Set(numbers).size, numbers.length);
      }
    }
  });
});
