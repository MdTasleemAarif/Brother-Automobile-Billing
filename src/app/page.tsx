import { NavigationLink as Link } from "@/components/NavigationLink";
import { BillsTable } from "@/components/BillsTable";
import { redirect } from "next/navigation";
import {
  buildBillListHref,
  parseBillListParams,
} from "@/lib/billList";
import { loadBillList } from "@/lib/billListData";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseBillListParams(await searchParams);
  const snapshot = await loadBillList(filters);

  if (filters.page !== snapshot.page.pagination.page) {
    redirect(buildBillListHref({ ...filters, page: snapshot.page.pagination.page }));
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-lg border border-[#87d8d8] bg-[#fffaf0] p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#0f9fa6]">
              Billing Workspace
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-[#082342]">
              All Bills
            </h1>
            <p className="mt-1 text-sm font-medium text-[#35526f]">
              Filter and open Estimate, Proforma, and Tax Invoice documents from one register.
            </p>
          </div>

          <Link
            href="/bills/new"
            className="inline-flex items-center justify-center rounded-lg bg-[#082342] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0f9fa6]"
          >
            + Create New Bill
          </Link>
        </div>
      </section>

      <BillsTable initialSnapshot={snapshot} />
    </div>
  );
}
