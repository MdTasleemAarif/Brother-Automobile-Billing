import type { Prisma } from "@prisma/client";
import type { DocumentType } from "./types";

export const BILL_PAGE_SIZE = 50;

export type BillTypeFilter = "ALL" | DocumentType;
export type BillListFilters = {
  typeFilter: BillTypeFilter;
  query: string;
  page: number;
};
export type BillPagination = ReturnType<typeof getBillPagination>;
export const BILL_TYPE_FILTERS: BillTypeFilter[] = ["ALL", "ESTIMATE", "PROFORMA", "TAX_INVOICE"];

export type BillListBill = {
  id: string;
  documentNumber: string | null;
  documentType: string;
  customerName: string;
  customerPhone: string | null;
  vehicleName: string;
  vehicleNo: string;
  serviceType: string | null;
  date: string;
  shareToken: string;
};

export type BillListPage = {
  bills: BillListBill[];
  pagination: BillPagination;
  typeFilter: BillTypeFilter;
  query: string;
};

export type BillListSnapshot = { page: BillListPage; pages: BillListPage[] };

export type RankedBillListRow = BillListBill & {
  allRank: number;
  typeRank: number;
  allCount: number;
  typeCount: number;
};

export function escapeBillSearch(query: string) {
  return query.replace(/[\\%_]/g, "\\$&");
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function parseBillListParams(
  params: Record<string, string | string[] | undefined>
): BillListFilters {
  const type = first(params.type);
  const typeFilter =
    type === "ESTIMATE" || type === "PROFORMA" || type === "TAX_INVOICE"
      ? type
      : "ALL";
  const requestedPage = first(params.page) || "1";
  const page = /^\d+$/.test(requestedPage) ? Number(requestedPage) : 1;

  return {
    typeFilter,
    query: (first(params.q) || "").trim(),
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function getBillListWhere({
  typeFilter,
  query,
}: Pick<BillListFilters, "typeFilter" | "query">): Prisma.BillWhereInput {
  const contains = escapeBillSearch(query);
  return {
    ...(typeFilter !== "ALL" ? { documentType: typeFilter } : {}),
    ...(query
      ? {
          OR: ["vehicleNo", "vehicleName", "customerName", "documentNumber"].map(
            (field) => ({ [field]: { contains, mode: "insensitive" as const } })
          ),
        }
      : {}),
  };
}

export function getBillPagination(totalCount: number, requestedPage: number) {
  const totalPages = Math.max(1, Math.ceil(totalCount / BILL_PAGE_SIZE));
  const validPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const page = Math.min(validPage, totalPages);
  const skip = (page - 1) * BILL_PAGE_SIZE;

  return {
    page,
    totalPages,
    totalCount,
    skip,
    start: totalCount === 0 ? 0 : skip + 1,
    end: Math.min(skip + BILL_PAGE_SIZE, totalCount),
  };
}

export function buildBillListHref({ typeFilter, query, page }: BillListFilters) {
  const params = new URLSearchParams();
  if (typeFilter !== "ALL") params.set("type", typeFilter);
  if (query.trim()) params.set("q", query.trim());
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/?${search}` : "/";
}

export function getBillListCacheKey({ typeFilter, query, page }: BillListFilters) {
  return JSON.stringify([query.trim(), typeFilter, page]);
}

export function buildBillListSnapshot(
  rows: RankedBillListRow[],
  filters: BillListFilters,
  includeTabs: boolean
): BillListSnapshot {
  const bills = new Map(rows.map(({ allRank, typeRank, allCount, typeCount, ...bill }) => [bill.id, bill]));

  function buildPage(typeFilter: BillTypeFilter, requestedPage: number): BillListPage {
    const totalCount = typeFilter === "ALL"
      ? rows[0]?.allCount || 0
      : rows.find((row) => row.documentType === typeFilter)?.typeCount || 0;
    const pagination = getBillPagination(totalCount, requestedPage);
    const matches = rows.filter((row) => {
      const rank = typeFilter === "ALL" ? row.allRank : row.typeRank;
      return (typeFilter === "ALL" || row.documentType === typeFilter)
        && rank > pagination.skip && rank <= pagination.end;
    });
    return {
      bills: matches.map((row) => bills.get(row.id)!),
      pagination,
      typeFilter,
      query: filters.query,
    };
  }

  const pages = includeTabs ? BILL_TYPE_FILTERS.map((type) => buildPage(type, 1)) : [];
  const page = filters.page === 1
    ? pages.find((entry) => entry.typeFilter === filters.typeFilter) || buildPage(filters.typeFilter, 1)
    : buildPage(filters.typeFilter, filters.page);
  return { page, pages };
}

export function getBillPageItems(page: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (page <= 4) return [1, 2, 3, 4, 5, "end-gap", totalPages] as const;
  if (page >= totalPages - 3) {
    return [
      1,
      "start-gap",
      ...Array.from({ length: 5 }, (_, i) => totalPages - 4 + i),
    ] as const;
  }
  return [1, "start-gap", page - 1, page, page + 1, "end-gap", totalPages] as const;
}
