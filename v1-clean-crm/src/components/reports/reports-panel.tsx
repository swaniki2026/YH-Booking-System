"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { STAGES } from "@/lib/types";

type Row = {
  id: string; number: string; customer: string; model: string; branch: string;
  salesExec: string; financier: string; due: string; verified: string;
  outstanding: string; age: number; stage: number; status: string; date: string;
  financeMode: string; taxDoc: boolean; taxReceipt: boolean;
};

const reports = [
  "1 · Pending bookings for invoices",
  "2 · Pending RTO tax payments",
  "3 · Pending HSRP orders",
  "4 · Pending bookings sales ex wise",
  "5 · Pending bookings location wise",
] as const;
const ranges = ["Today", "Week", "MTD", "YTD", "All", "Custom"] as const;
const csvNames = ["pending-invoices", "rto-tax-payments", "hsrp-orders", "sales-ex-wise", "location-wise"] as const;

const toNumber = (value: string) => Number(String(value ?? "").replace(/[₹,\s]/g, "")) || 0;
const csvCell = (value: string | number) => {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

function inRange(date: string, range: string, from: string, to: string) {
  if (range === "All") return true;
  if (range === "Custom") return (!from || date >= from) && (!to || date <= to);
  const d = new Date(date), now = new Date();
  if (range === "Today") return d.toDateString() === now.toDateString();
  if (range === "Week") { const diff = (now.getTime() - d.getTime()) / 86400000; return diff <= 7; }
  if (range === "MTD") return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  if (range === "YTD") return d.getFullYear() === now.getFullYear();
  return true;
}

export function AutoRefresh({ intervalMs = 30000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), intervalMs);
    return () => window.clearInterval(timer);
  }, [router, intervalMs]);
  return null;
}

export function ReportsPanel({ rows, branches, models, execs }: { rows: Row[]; branches: string[]; models: string[]; execs: string[] }) {
  const [report, setReport] = useState<(typeof reports)[number]>(reports[0]);
  const [range, setRange] = useState<(typeof ranges)[number]>("All");
  const [branch, setBranch] = useState("");
  const [model, setModel] = useState("");
  const [finance, setFinance] = useState("");
  const [exec, setExec] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filtered = useMemo(() => rows.filter((r) =>
    inRange(r.date, range, from, to) &&
    (!branch || r.branch === branch) &&
    (!model || r.model === model) &&
    (!finance || r.financeMode === finance) &&
    (!exec || r.salesExec === exec)
  ), [rows, range, from, to, branch, model, finance, exec]);

  const buckets = useMemo(() => {
    const invoices = filtered.filter((r) => r.stage >= 1 && r.stage <= 3);
    const tax = filtered.filter((r) => (r.stage === 4 || r.stage === 5) && (!r.taxDoc || !r.taxReceipt));
    const hsrp = filtered.filter((r) => r.stage === 7);
    const sales = filtered.filter((r) => r.stage >= 1 && r.stage <= 8);
    const location = filtered.filter((r) => r.stage >= 1 && r.stage <= 8);
    return { invoices, tax, hsrp, sales, location };
  }, [filtered]);

  const group = (list: Row[], keyFn: (r: Row) => string) => {
    const map = new Map<string, { count: number; due: number; verified: number; outstanding: number; age: number }>();
    for (const r of list) {
      const k = keyFn(r);
      const cur = map.get(k) ?? { count: 0, due: 0, verified: 0, outstanding: 0, age: 0 };
      cur.count++; cur.due += toNumber(r.due); cur.verified += toNumber(r.verified);
      cur.outstanding += toNumber(r.outstanding); cur.age = Math.max(cur.age, r.age);
      map.set(k, cur);
    }
    return Array.from(map.entries());
  };
  const fmt = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  const sel = (value: string, set: (v: string) => void, options: string[], all: string) => (
    <select value={value} onChange={(e) => set(e.target.value)} className="input !min-h-0 !w-auto !py-2 !text-xs">
      <option value="">{all}</option>{options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  const cashKey = (r: Row) => r.financier || "— Cash —";
  const execKey = (r: Row) => r.salesExec;
  const locationKey = (r: Row) => r.branch;

  function exportCsv() {
    let header: string[];
    let data: (string | number)[][];
    if (report === reports[0]) {
      header = ["Group", "Bookings", "Total due", "Verified", "Outstanding", "Oldest (days)"];
      data = group(buckets.invoices, cashKey).map(([k, v]) => [k, v.count, v.due, v.verified, v.outstanding, v.age]);
    } else if (report === reports[1]) {
      header = ["Booking", "Customer", "Model", "Stage", "Due", "Outstanding", "Age (days)"];
      data = buckets.tax.map((r) => [r.number, r.customer, r.model, STAGES[r.stage - 1]?.label ?? r.status, toNumber(r.due), toNumber(r.outstanding), r.age]);
    } else if (report === reports[2]) {
      header = ["Booking", "Customer", "Model", "Branch", "Stage", "Age (days)"];
      data = buckets.hsrp.map((r) => [r.number, r.customer, r.model, r.branch, "HSRP", r.age]);
    } else if (report === reports[3]) {
      header = ["Sales executive", "Bookings", "Total due", "Verified", "Outstanding", "Oldest (days)"];
      data = group(buckets.sales, execKey).map(([k, v]) => [k, v.count, v.due, v.verified, v.outstanding, v.age]);
    } else {
      header = ["Location", "Bookings", "Total due", "Verified", "Outstanding", "Oldest (days)"];
      data = group(buckets.location, locationKey).map(([k, v]) => [k, v.count, v.due, v.verified, v.outstanding, v.age]);
    }
    const csv = [header, ...data].map((line) => line.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `yash-honda-${csvNames[reports.indexOf(report)]}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      <div className="seg flex flex-wrap gap-2">{reports.map((r) => <button key={r} onClick={() => setReport(r)} className={cn("chip", report === r && "active")}>{r}</button>)}</div>

      <section className="card">
        <div className="flex items-center justify-between gap-2"><div className="eyebrow red">Filters</div><button type="button" onClick={exportCsv} className="btn ghost sm" title={`Download ${report} as CSV`}>Export CSV</button></div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-2">{ranges.map((r) => <button key={r} onClick={() => setRange(r)} className={cn("chip", range === r && "active")}>{r}</button>)}</div>
          {sel(branch, setBranch, branches, "All branches")}
          {sel(model, setModel, models, "All models")}
          {sel(finance, setFinance, ["cash", "finance"], "All finance")}
          {sel(exec, setExec, execs, "All sales execs")}
          {range === "Custom" ? <><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input !min-h-0 !w-auto !py-2 !text-xs" /><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input !min-h-0 !w-auto !py-2 !text-xs" /></> : null}
        </div>
        <div className="mt-2 text-[11px] text-muted">{filtered.length} bookings match the selected filters</div>
      </section>

      {report === reports[0] ? <section className="card"><h2 className="text-base font-bold text-heading">Pending bookings for invoices</h2><div className="tablewrap mt-3"><table><thead><tr><th>Group</th><th>Bookings</th><th>Total due</th><th>Verified</th><th>Outstanding</th><th>Oldest</th></tr></thead><tbody>{group(buckets.invoices, cashKey).map(([k, v]) => <tr key={k} className="row-warn"><td><b>{k}</b></td><td>{v.count}</td><td>{fmt(v.due)}</td><td>{fmt(v.verified)}</td><td>{fmt(v.outstanding)}</td><td className="font-bold text-warn">{v.age}d</td></tr>)}</tbody></table></div></section> : null}

      {report === reports[1] ? <section className="card"><h2 className="text-base font-bold text-heading">Pending RTO tax payments</h2><div className="tablewrap mt-3"><table><thead><tr><th>Booking</th><th>Customer</th><th>Model</th><th>Stage / pending</th><th>Due</th><th>Outstanding</th><th>Age</th></tr></thead><tbody>{buckets.tax.map((r) => <tr key={r.id} className="row-warn"><td><b>{r.number}</b></td><td>{r.customer}</td><td>{r.model}</td><td>{STAGES[r.stage - 1]?.label ?? r.status}{!r.taxDoc ? " · payment pending" : !r.taxReceipt ? " · receipt pending" : ""}</td><td>{r.due}</td><td>{r.outstanding}</td><td className="font-bold text-warn">{r.age}d</td></tr>)}</tbody></table></div></section> : null}

      {report === reports[2] ? <section className="card"><h2 className="text-base font-bold text-heading">Pending HSRP orders</h2><div className="tablewrap mt-3"><table><thead><tr><th>Booking</th><th>Customer</th><th>Model</th><th>Branch</th><th>Stage</th><th>Age</th></tr></thead><tbody>{buckets.hsrp.map((r) => <tr key={r.id} className="row-warn"><td><b>{r.number}</b></td><td>{r.customer}</td><td>{r.model}</td><td>{r.branch}</td><td>HSRP</td><td className="font-bold text-warn">{r.age}d</td></tr>)}</tbody></table></div></section> : null}

      {report === reports[3] ? <section className="card"><h2 className="text-base font-bold text-heading">Pending bookings · Sales executive wise</h2><div className="tablewrap mt-3"><table><thead><tr><th>Sales executive</th><th>Bookings</th><th>Total due</th><th>Verified</th><th>Outstanding</th><th>Oldest</th></tr></thead><tbody>{group(buckets.sales, execKey).map(([k, v]) => <tr key={k} className="row-warn"><td><b>{k}</b></td><td>{v.count}</td><td>{fmt(v.due)}</td><td>{fmt(v.verified)}</td><td>{fmt(v.outstanding)}</td><td className="font-bold text-warn">{v.age}d</td></tr>)}</tbody></table></div></section> : null}

      {report === reports[4] ? <section className="card"><h2 className="text-base font-bold text-heading">Pending bookings · Location wise</h2><div className="tablewrap mt-3"><table><thead><tr><th>Location</th><th>Bookings</th><th>Total due</th><th>Verified</th><th>Outstanding</th><th>Oldest</th></tr></thead><tbody>{group(buckets.location, locationKey).map(([k, v]) => <tr key={k} className="row-warn"><td><b>{k}</b></td><td>{v.count}</td><td>{fmt(v.due)}</td><td>{fmt(v.verified)}</td><td>{fmt(v.outstanding)}</td><td className="font-bold text-warn">{v.age}d</td></tr>)}</tbody></table></div></section> : null}
    </div>
  );
}
