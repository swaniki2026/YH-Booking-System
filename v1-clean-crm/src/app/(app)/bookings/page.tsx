import Link from "next/link";
import { StagePipeline } from "@/components/shell/stage-pipeline";
import { getBookingsPage, getSummary } from "@/lib/data";
import { maskPhone } from "@/lib/masking";
import { ageInDays } from "@/lib/age";
import { canSeeContacts, getProfile } from "@/lib/auth";

export default async function BookingsPage({ searchParams }: PageProps<"/bookings">) {
  const params = await searchParams;
  const stage = params.stage ? Number(String(params.stage)) : undefined;
  const q = params.q ? String(params.q) : "";
  const owner = params.owner ? String(params.owner) : undefined;
  const branch = params.branch ? String(params.branch) : undefined;
  const sortKey = params.sort ? String(params.sort) : "";
  const sortDir = params.dir === "desc" ? "desc" : "asc";
  const page = params.page ? Math.max(1, Number(String(params.page))) : 1;
  const pageSize = 50;

  const profile = await getProfile();
  const [summary, result] = await Promise.all([
    getSummary(),
    getBookingsPage({
      stage, ownerId: owner === "me" && profile ? profile.id : undefined,
      branch, returned: params.returned === "1", q,
      sortKey, sortDir, page, pageSize,
    }),
  ]);
  const rows = result.rows;
  const canView = profile ? await canSeeContacts(profile) : false;
  const totalPages = Math.max(1, Math.ceil(result.total / pageSize));

  const formatDue = (value: string): string => {
    const amount = Number(value.replace(/[₹,\s]/g, ""));
    return `₹${(Number.isFinite(amount) ? Math.ceil(amount) : 0).toLocaleString("en-IN")}`;
  };
  const hrefWith = (overrides: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const values: Record<string, string | number | undefined> = {
      stage, owner, branch, q, sort: sortKey, dir: sortDir,
      returned: params.returned === "1" ? "1" : undefined, page, ...overrides,
    };
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined && value !== "") p.set(key, String(value));
    }
    const query = p.toString();
    return query ? `/bookings?${query}` : "/bookings";
  };
  const sortHref = (key: string) => hrefWith({ sort: key, dir: sortKey === key && sortDir === "asc" ? "desc" : "asc", page: 1 });
  const th = (key: string, label: string) => (
    <th className={sortKey === key ? "bookings-sort active" : "bookings-sort"}>
      <Link href={sortHref(key)}>{label}{sortKey === key ? (sortDir === "asc" ? " ▲" : " ▼") : " ↕"}</Link>
    </th>
  );

  return (
    <div className="bookings-page">
      <div className="bookings-head flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0"><h1 className="m-0 text-xl font-bold text-heading lg:text-2xl">Bookings</h1><p className="mb-0 mt-0.5 text-xs text-muted lg:text-sm">{result.total} matching · {summary.total} total · {summary.ready} ready for delivery</p></div>
      </div>

      <StagePipeline counts={summary.counts} total={summary.total} />

      <form method="get" className="bookings-search card">
        <input name="q" defaultValue={q} placeholder="Search booking no, customer, mobile, model…" className="input" />
        <input type="hidden" name="stage" value={stage ?? ""} />
        <input type="hidden" name="owner" value={owner ?? ""} />
        <input type="hidden" name="branch" value={branch ?? ""} />
        <input type="hidden" name="returned" value={params.returned === "1" ? "1" : ""} />
        <input type="hidden" name="sort" value={sortKey} />
        <input type="hidden" name="dir" value={sortDir} />
      </form>

      <section className="bookings-table-card card">
        <div className="tablewrap bookings-tablewrap">
          <table className="bookings-table">
            <colgroup>
              <col className="bookings-col-id" /><col className="bookings-col-customer" /><col className="bookings-col-model" />
              <col className="bookings-col-branch" /><col className="bookings-col-stage" /><col className="bookings-col-age" />
              <col className="bookings-col-due" /><col className="bookings-col-action" />
            </colgroup>
            <thead><tr>{th("id", "Booking ID")}{th("customer", "Customer")}{th("model", "Model")}{th("branch", "Branch")}{th("stage", "Stage")}{th("age", "Ageing")}{th("due", "Total due")}<th className="bookings-actions" aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.map((b) => {
                const tone = b.stage >= 7 ? "row-done" : b.status === "Returned" ? "row-breach" : "row-warn";
                return <tr key={b.id} className={tone}>
                  <td><Link href={`/bookings/${b.id}`} className="bidlink">{b.booking_number}</Link></td>
                  <td><b>{b.customer_name}</b><div className="bookings-secondary">{canView ? b.customer_mobile : maskPhone(b.customer_mobile)}</div></td>
                  <td>{b.model}</td><td>{b.branch}</td>
                  <td><span className={`badge ${b.stage >= 7 ? "green" : b.status === "Returned" ? "red" : "amber"}`}><i />{b.status}</span></td>
                  <td className="font-bold text-warn">{ageInDays(b.created_at)}d</td>
                  <td className="num">{formatDue(b.total_due)}</td>
                  <td className="bookings-actions"><Link href={`/bookings/${b.id}`} className="btn sm primary">View</Link></td>
                </tr>;
              })}
              {rows.length === 0 ? <tr><td colSpan={8} className="py-4 text-center text-xs text-muted">No bookings found.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex items-center justify-center gap-2">
        <Link href={hrefWith({ page: Math.max(1, page - 1) })} className={`btn sm ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}>← Prev</Link>
        <span className="text-xs font-semibold text-muted">Page {page} of {totalPages}</span>
        <Link href={hrefWith({ page: Math.min(totalPages, page + 1) })} className={`btn sm ${page >= totalPages ? "pointer-events-none opacity-40" : ""}`}>Next →</Link>
      </div>
    </div>
  );
}
