import { StagePipeline } from "@/components/shell/stage-pipeline";
import { ReportsPanel } from "@/components/reports/reports-panel";
import { deriveStats, getBookings } from "@/lib/data";
import { getBranches, getProfileNames, getVehicleModels } from "@/lib/master-data";
import { ageInDays } from "@/lib/age";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const profile = await getProfile();
  if (!profile || !["Admin", "CEO", "Owner"].includes(profile.role)) redirect("/home");
  const params = await searchParams;
  const branch = params.branch ? String(params.branch) : undefined;
  const [bookings, names, models, branchList] = await Promise.all([
    getBookings(), getProfileNames(), getVehicleModels(), getBranches(),
  ]);
  const totals = deriveStats(bookings);
  const scoped = branch && branch !== "All branches" ? bookings.filter((b) => b.branch === branch) : bookings;
  const rows = scoped.map((b) => ({
    id: b.id, number: b.booking_number, customer: b.customer_name,
    model: b.model, branch: b.branch,
    salesExec: b.sales_executive_id ? (names.get(String(b.sales_executive_id)) ?? "—") : "—",
    financier: b.financier ?? "",
    due: b.total_due, verified: b.verified, outstanding: b.outstanding,
    age: ageInDays(b.created_at), stage: b.stage, status: b.status,
    date: b.booking_date, financeMode: b.finance_mode ?? "cash",
    taxDoc: Boolean(b.tax_doc_number), taxReceipt: Boolean(b.tax_receipt_path),
  }));

  return (
    <div className="space-y-3">
      <div><h1 className="m-0 text-xl font-bold text-heading lg:text-2xl">Reports</h1><p className="mb-0 mt-1 text-xs text-muted lg:text-sm">Detailed, filterable reports by date, branch, model, finance and sales executive</p></div>
      <StagePipeline counts={totals.counts} total={totals.total} />
      <ReportsPanel
        rows={rows}
        branches={branchList}
        models={models}
        execs={Array.from(names.values())}
      />
    </div>
  );
}
