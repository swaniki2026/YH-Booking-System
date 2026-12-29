import Link from "next/link";
import { STAGES } from "@/lib/types";

export function StagePipeline({ counts, total }: { counts: Record<number, number>; total: number }) {
  return (
    <section className="card stage-pipeline !p-2">
      <div className="mb-1.5 text-center">
        <h2 className="m-0 text-base font-bold text-heading sm:text-lg">Stage pipeline · vehicles by activity</h2>
        <span className="stage-hint">Click a stage to drill down</span>
      </div>
      <div className="grid grid-cols-4 gap-1 md:grid-cols-8">
        {STAGES.map((s) => {
          const count = counts[s.n] ?? 0;
          const percent = total ? Math.round((count / total) * 100) : 0;
          return (
            <Link key={s.n} href={`/bookings?stage=${s.n}`}
              className="stage-card rounded-lg border border-line bg-surface px-1 py-2 text-center">
              <div className="stage-dot mx-auto mb-1 grid place-items-center rounded-full bg-sunken text-muted">{s.n}</div>
              <div className="stage-label truncate text-heading">{s.short}</div>
              <div className="stage-owner truncate text-muted">{s.owner}</div>
              <div className="stage-count num whitespace-nowrap font-bold text-heading">
                {count} <span className="text-brand">({percent}%)</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
