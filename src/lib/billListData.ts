import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createBillPdfShareToken } from "@/lib/shareTokens";
import {
  BILL_PAGE_SIZE,
  buildBillListSnapshot,
  escapeBillSearch,
  type BillListFilters,
  type RankedBillListRow,
} from "@/lib/billList";

type RankedDatabaseBill = Omit<RankedBillListRow, "date" | "shareToken" | "allRank" | "typeRank" | "allCount" | "typeCount"> & {
  date: Date;
  allRank: bigint;
  typeRank: bigint;
  allCount: bigint;
  typeCount: bigint;
};

export async function loadBillList(filters: BillListFilters, includeTabs = true) {
  const search = `%${escapeBillSearch(filters.query)}%`;
  const searchWhere = filters.query ? Prisma.sql`
    AND ("vehicleNo" ILIKE ${search} OR "vehicleName" ILIKE ${search}
      OR "customerName" ILIKE ${search} OR "documentNumber" ILIKE ${search})
  ` : Prisma.empty;
  const rank = filters.typeFilter === "ALL" ? Prisma.sql`"allRank"` : Prisma.sql`"typeRank"`;
  const typeWhere = filters.typeFilter === "ALL" ? Prisma.sql`TRUE` : Prisma.sql`"documentType" = ${filters.typeFilter}`;
  const skip = BigInt(filters.page - 1) * BigInt(BILL_PAGE_SIZE);
  const end = skip + BigInt(BILL_PAGE_SIZE);
  const tabRows = includeTabs ? Prisma.sql`
    OR "allRank" <= ${BILL_PAGE_SIZE}
    OR ("documentType" IN ('ESTIMATE', 'PROFORMA', 'TAX_INVOICE') AND "typeRank" <= ${BILL_PAGE_SIZE})
  ` : Prisma.empty;

  // Window ranks fetch bounded first pages and counts together, without loading the full register.
  const rows = await prisma.$queryRaw<RankedDatabaseBill[]>(Prisma.sql`
    WITH ranked AS (
      SELECT "id", "documentNumber", "documentType", "customerName", "customerPhone",
        "vehicleName", "vehicleNo", "serviceType", "date",
        ROW_NUMBER() OVER (ORDER BY "createdAt" DESC, "id" DESC) AS "allRank",
        ROW_NUMBER() OVER (PARTITION BY "documentType" ORDER BY "createdAt" DESC, "id" DESC) AS "typeRank",
        COUNT(*) OVER () AS "allCount",
        COUNT(*) OVER (PARTITION BY "documentType") AS "typeCount"
      FROM "Bill"
      WHERE TRUE ${searchWhere}
    )
    SELECT * FROM ranked
    WHERE "allRank" = 1
      OR (${typeWhere} AND (${rank} = 1 OR (${rank} > ${skip} AND ${rank} <= ${end})))
      ${tabRows}
    ORDER BY "allRank"
  `);

  return buildBillListSnapshot(rows.map((row) => ({
    ...row,
    date: row.date.toISOString(),
    allRank: Number(row.allRank),
    typeRank: Number(row.typeRank),
    allCount: Number(row.allCount),
    typeCount: Number(row.typeCount),
    shareToken: createBillPdfShareToken(row.id),
  })), filters, includeTabs);
}
