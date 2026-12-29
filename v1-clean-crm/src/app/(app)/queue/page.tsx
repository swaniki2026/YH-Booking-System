import Link from "next/link";
import { getBookingsPage } from "@/lib/data";
import { STAGES } from "@/lib/types";
import { ageInDays } from "@/lib/age";
import { AutoRefresh as QueueAutoRefresh } from "@/components/reports/reports-panel";

export default async function QueuePage({ searchParams }: PageProps<"/queue">) {
  const params = await searchParams;
  const branch = params.branch ? String(params.branch) : undefined;
  const branchLabel = branch && branch !== "All branches" ? branch : "All branches";
  const sortKey = params.sort ? String(params.sort) : "";
  const sortDir = params.dir === "desc" ? "desc" : "asc";
  const page = params.page ? Math.max(1, Number(String(params.page))) : 1;
  const pageSize = 50;
  const result = await getBookingsPage({ branch, page, pageSize, sortKey, sortDir });
  const rows = result.rows;
  const totalPages = Math.max(1, Math.ceil(result.total / pageSize));
  const hrefWith = (overrides: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const values: Record<string, string | number | undefined> = {
      branch, sort: sortKey, dir: sortDir, page, ...overrides,
    };
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined && value !== "") p.set(key, String(value));
    }
    const query = p.toString();
    return query ? `/queue?${query}` : "/queue";
  };
  const sortHref = (key: string) => hrefWith({ sort: key, dir: sortKey === key && sortDir === "asc" ? "desc" : "asc", page: 1 });
  const th = (key: string, label: string) => (
    <th className={sortKey === key ? "queue-sort active" : "queue-sort"}>
      <Link href={sortHref(key)}>{label}{sortKey === key ? (sortDir === "asc" ? " ▲" : " ▼") : " ↕"}</Link>
    </th>
  );

  return (
    <div className="queue-page space-y-3">
      <QueueAutoRefresh intervalMs={30000} />
      <div><h1 className="m-0 text-xl font-bold text-heading">My Queue</h1><p className="mb-0 mt-1 text-xs text-muted">{result.total} bookings · {branchLabel} · live queue, updates appear automatically every 30s</p></div>
      <div className="greenbox"><span className="liveDot mr-2 inline-block h-2 w-2 rounded-full bg-ok" />Live queue · {branchLabel} · refreshes automatically</div>
        <section className="card"><div className="tablewrap"><table><thead><tr>{th("id", "Booking ID")}{th("customer", "Customer")}{th("model", "Model")}{th("stage", "Stage")}<th className="queue-sort">Status</th>{th("age", "Ageing")}<th className="queue-actions" aria-label="Actions" /></tr></thead><tbody>
        {rows.map((b) => {
          const tone = b.stage >= 7 ? "row-done" : b.status === "Returned" ? "row-breach" : "row-warn";
          return <tr key={b.id} className={tone}>
            <td><Link href={`/bookings/${b.id}`} className="bidlink">{b.booking_number}</Link></td>
            <td><b>{b.customer_name}</b></td><td>{b.model}</td>
            <td>{STAGES[b.stage - 1]?.label}</td><td>{b.status}</td>
            <td className="font-bold text-warn">{ageInDays(b.created_at)}d</td>
            <td><Link href={`/bookings/${b.id}`} className="btn sm primary">Open</Link></td>
          </tr>;
        })}
        {rows.length === 0 ? <tr><td colSpan={7} className="py-6 text-xs text-muted">No bookings in the queue.</td></tr> : null}
      </tbody></table></div></section>
      <div className="flex items-center justify-center gap-2">
        <Link href={hrefWith({ page: Math.max(1, page - 1) })} className={`btn sm ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}>← Prev</Link>
        <span className="text-xs font-semibold text-muted">Page {page} of {totalPages}</span>
        <Link href={hrefWith({ page: Math.min(totalPages, page + 1) })} className={`btn sm ${page >= totalPages ? "pointer-events-none opacity-40" : ""}`}>Next →</Link>
      </div>
    </div>
  );
}
