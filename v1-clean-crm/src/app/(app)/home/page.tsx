import Link from "next/link";
import { StagePipeline } from "@/components/shell/stage-pipeline";
import { getProfile } from "@/lib/auth";
import { deriveStats, getBookings } from "@/lib/data";
import { ageInDays } from "@/lib/age";
import { STAGES } from "@/lib/types";

export default async function HomePage({ searchParams }: PageProps<"/home">) {
  const params = await searchParams;
  const branch = params.branch ? String(params.branch) : undefined;
  const branchLabel = branch && branch !== "All branches" ? branch : "All branches";
  const withBranch = (href: string) => {
    if (!branch || branch === "All branches") return href;
    return `${href}${href.includes("?") ? "&" : "?"}${new URLSearchParams({ branch }).toString()}`;
  };
  const [profile, allBookings] = await Promise.all([getProfile(), getBookings()]);
  const bookings = branch && branch !== "All branches" ? allBookings.filter((b) => b.branch === branch) : allBookings;
  const totals = deriveStats(bookings);
  const counts = totals.counts;
  const mine = profile ? bookings.filter((b) => b.sales_executive_id === profile.id) : [];

  const kpis = [
    { label: "My tasks", value: mine.length, href: withBranch("/bookings?owner=me"), tone: "text-brand" },
    { label: "Group queue", value: bookings.length, href: withBranch("/bookings?owner=group"), tone: "text-heading" },
    { label: "Returned", value: totals.returned, href: withBranch("/bookings?returned=1"), tone: "text-heading" },
    { label: "Ready today", value: totals.ready, href: withBranch("/bookings?stage=8"), tone: "text-ok" },
  ];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h1 className="m-0 text-lg font-bold text-heading">Good morning, {profile?.name ?? "Yash Honda"}</h1>
          <p className="m-0 text-xs text-muted">{branchLabel} · {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
        </div>
        <span className="badge red"><i />{branchLabel}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="card home-kpi !py-2" title={`Drill down into ${k.label}`}>
            <div className={`num text-2xl font-bold tracking-tight ${k.tone}`}>{k.value}</div>
            <div className="text-[11px] font-semibold text-muted">{k.label}</div>
          </Link>
        ))}
      </div>

      <StagePipeline counts={counts} total={totals.total} />

      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="m-0 text-base font-bold text-heading lg:text-lg">My tasks</h2>
          <span className="text-[11px] text-muted">Sorted by age</span>
        </div>

        <div className="hidden lg:block">
          <div className="tablewrap">
            <table>
              <thead><tr><th>Booking ID</th><th>Customer</th><th>Vehicle</th><th>Total due</th><th>Current stage</th><th>Ageing</th></tr></thead>
              <tbody>
                {mine.map((b) => (
                  <tr key={b.id} className={b.status === "Returned" ? "row-breach" : b.stage >= 7 ? "row-done" : "row-warn"}>
                    <td><Link href={`/bookings/${b.id}`} className="bidlink">{b.booking_number}</Link></td>
                    <td><b>{b.customer_name}</b></td>
                    <td>{b.model} · {b.colour}</td>
                    <td className="num">₹{b.total_due}</td>
                    <td>{STAGES[b.stage - 1]?.label ?? b.status}</td>
                    <td className="font-bold text-warn">{ageInDays(b.created_at)}d</td>
                  </tr>
                ))}
                {mine.length === 0 ? <tr><td colSpan={6} className="py-3 text-xs text-muted">No tasks assigned to you.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:hidden">
          <hr className="my-3 border-line-soft" />
          {mine.length === 0 ? <p className="py-4 text-center text-xs text-muted">No tasks assigned to you.</p> : mine.slice(0, 5).map((b) => (
            <Link key={b.id} href={`/bookings/${b.id}`} className="item flex items-center justify-between gap-3 border-b border-line-soft py-3 last:border-0">
              <div className="text-left"><div className="text-[13px] font-bold text-heading">{b.booking_number}</div><div className="text-[11px] text-muted">{b.customer_name} · {b.model}</div></div>
              <div className="text-right"><span className={`badge ${b.stage >= 8 ? "green" : b.status === "Returned" ? "red" : "amber"}`}><i />{b.status}</span><div className="text-[11px] font-bold text-warn">{ageInDays(b.created_at)}d</div></div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
