"use client";

import { useMemo, useState } from "react";

export type AuditRow = {
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: unknown;
  created_at: string;
  actor: string;
};

export function AuditTable({ rows }: { rows: AuditRow[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const haystack = [
        row.action,
        row.entity_type,
        row.entity_id,
        row.actor,
        row.created_at,
        new Date(row.created_at).toLocaleString("en-IN"),
        JSON.stringify(row.metadata ?? {}),
      ].map((value) => String(value ?? "").toLowerCase());
      return haystack.some((value) => value.includes(q));
    });
  }, [rows, query]);

  return (
    <>
      <section className="card">
        <input
          className="input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search actor, action, booking or date…"
          aria-label="Search audit log"
        />
        <div className="mt-2 text-[11px] text-muted">
          Showing {filtered.length} of {rows.length} events
        </div>
      </section>
      <section className="card">
        <div className="tablewrap">
          <table>
            <thead>
              <tr><th>Action</th><th>Actor</th><th>Entity</th><th>Reference</th><th>Timestamp</th></tr>
            </thead>
            <tbody>
              {filtered.map((row, index) => (
                <tr key={`${row.created_at}-${row.action}-${index}`} className="row-done">
                  <td><b>{row.action}</b></td>
                  <td>{row.actor}</td>
                  <td>{row.entity_type}</td>
                  <td>{row.entity_id ?? "—"}</td>
                  <td>{new Date(row.created_at).toLocaleString("en-IN")}</td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-xs text-muted">No audit events match this search.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
