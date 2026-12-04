import { NextRequest, NextResponse } from "next/server";
import { parseBillListParams } from "@/lib/billList";
import { loadBillList } from "@/lib/billListData";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const filters = parseBillListParams({
      type: params.get("type") || undefined,
      q: params.get("q") || undefined,
      page: params.get("page") || undefined,
    });
    const includeTabs = params.get("tabs") === "1";
    let snapshot = await loadBillList(filters, includeTabs);
    if (snapshot.page.pagination.page !== filters.page) {
      snapshot = await loadBillList({ ...filters, page: snapshot.page.pagination.page }, includeTabs);
    }
    return NextResponse.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Bill list loading error:", error);
    return NextResponse.json({ error: "Unable to load bills. Please try again." }, { status: 500 });
  }
}
