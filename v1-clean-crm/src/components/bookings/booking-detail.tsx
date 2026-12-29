"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { maskEmail, maskPhone } from "@/lib/masking";
import { ageInDays } from "@/lib/age";
import { addReceipt, type ActionState } from "@/app/actions/workflow-actions";

const initial: ActionState = {};
import { STAGES } from "@/lib/types";
import type { Booking } from "@/lib/types";

const tabs = ["Overview", "Payments", "Documents", "Workflow", "Activity"] as const;
const stamp: Record<number, string> = {};

export function BookingDetail({ booking, showContacts, receipts }: {
  booking: Booking;
  showContacts: boolean;
  receipts: { reference: string; received_on: string; amount: number; payment_mode: string; status: string }[];
}) {
  const [active, setActive] = useState<(typeof tabs)[number]>("Overview");
  const [receiptState, receiptAction] = useActionState(addReceipt, initial);
  const age = ageInDays(booking.created_at);

  return (
    <div className="space-y-3">
      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><div className="text-[20px] font-bold tracking-tight text-heading num">{booking.booking_number}</div><div className="mt-1 text-[11px] text-muted">{booking.branch} · {booking.business_line} · Created {booking.booking_date}</div></div>
          <div className="flex gap-2"><Link href="/bookings" className="btn ghost sm">Back to list</Link><Link href={`/work/${booking.id}`} className="btn primary sm">Open in workflow</Link></div>
        </div>
        <div className="my-3 flex flex-wrap gap-2">
          <span className={`badge ${booking.manager_approved_at ? "green" : "grey"}`}><i />{booking.manager_approved_at ? "Manager approved" : "Awaiting manager"}</span>
          <span className={`badge ${booking.accounts_cleared_at ? "green" : "amber"}`}><i />{booking.accounts_cleared_at ? "Cleared for invoice" : "Awaiting Accounts"}</span>
          <span className={`badge ${booking.stage === 11 ? "green" : "grey"}`}><i />{STAGES[booking.stage - 1]?.label}</span>
        </div>
        <hr className="my-3 border-line-soft" />
        <div className="detailmeta">
          <div><div className="eyebrow">Customer</div><div className="strong">{booking.customer_name}</div><div className="text-[10px] text-muted">{showContacts ? booking.customer_mobile : maskPhone(booking.customer_mobile)}</div><div className="text-[10px] text-muted">{showContacts && booking.customer_email ? maskEmail(booking.customer_email) : "—"}</div></div>
          <div><div className="eyebrow">Booking date</div><div className="strong">{booking.booking_date}</div><div className="text-[10px] text-muted">10:24 IST</div></div>
          <div><div className="eyebrow">Ageing</div><div className="strong text-warn">{age} days</div><div className="text-[10px] text-muted">since booking</div></div>
          <div><div className="eyebrow">Vehicle</div><div className="strong">{booking.model}</div><div className="text-[10px] text-muted">{booking.colour}</div></div>
          <div><div className="eyebrow">Financier</div><div className="strong">{booking.financier ?? "—"}</div><div className="text-[10px] text-muted">{booking.business_line}</div></div>
          <div><div className="eyebrow">Pending with</div><div className="strong">{STAGES[booking.stage]?.owner ?? "—"}</div><div className="text-[10px] text-muted">{STAGES[booking.stage - 1]?.label}</div></div>
        </div>
      </section>

      <section className="pay-strip">
        {[["Total due", booking.total_due], ["Verified", booking.verified], ["Outstanding", booking.outstanding], ["Receipts", String(receipts.length)], ["Status", booking.fully_paid_at ? "Paid" : "Pending"]].map(([label, value]) => (
          <div className="pay-cell" key={label}><div className="pay-label">{label}</div><div className="pay-val num">{label === "Status" || label === "Receipts" ? value : `₹${value}`}</div></div>
        ))}
      </section>
      {booking.fully_paid_at ? <div className="greenbox">✓ Fully paid — Accounts confirmed · {new Date(booking.fully_paid_at).toLocaleDateString("en-IN")}</div> : <div className="amberbox">Payment confirmation pending — the RTO stage cannot be initiated until Accounts confirms full payment.</div>}

      <section className="card">
        <div className="stepper">
          {STAGES.map((s) => {
            const cls = s.n < booking.stage ? "done" : s.n === booking.stage ? "current" : "";
            return <div key={s.n} className={`step ${cls}`}><span className="dot">{s.n < booking.stage ? "✓" : s.n}</span><span className="st-label">{s.short}</span><span className="st-date">{booking.stage === 5 && s.n === 5 ? "Pending" : stamp[s.n] ?? "—"}</span></div>;
          })}
        </div>
        <div className="mt-3 flex gap-2 text-xs text-muted"><strong className="text-heading">Step {booking.stage} of {STAGES.length}</strong><span>·</span><span>{STAGES[booking.stage - 1]?.label} · click any stage for details</span></div>
      </section>

      <section className="card">
        <div className="eyebrow red">Next action</div>
        <h2 className="mt-1 text-base font-bold text-heading">{STAGES[booking.stage - 1]?.label}</h2>
        <p className="mt-1 text-[11px] text-muted">Current owner: {STAGES[booking.stage - 1]?.owner}. Open the workflow to complete this stage — the tool validates all required checks before creating the next task.</p>
        <Link href={`/work/${booking.id}`} className="btn primary block mt-3">Open workflow for this booking</Link>
      </section>

      <div className="tabs">
        {tabs.map((t) => <button key={t} className={`tab ${active === t ? "active" : ""}`} onClick={() => setActive(t)}>{t}</button>)}
      </div>

      {active === "Overview" ? (
        <div className="space-y-3">
          <section className="card"><div className="eyebrow green">Approvals</div>
            {[
              ["Manager approval", booking.manager_approved_at, booking.chassis_last4 ? `Chassis …${booking.chassis_last4}` : ""],
              ["Cleared for invoicing", booking.accounts_cleared_at, ""],
              ["Fully paid confirmed", booking.fully_paid_at, ""],
              ["OK for RTO", booking.invoice_ok_rto_at, ""],
              ["OK for PDI", booking.invoice_ok_pdi_at, ""],
            ].map(([label, value, extra]) => <div key={String(label)} className="item flex items-center gap-2 border-b border-line-soft py-3 last:border-0"><span className={`grid h-[18px] w-[18px] place-items-center rounded-full text-[10px] font-bold ${value ? "bg-ok-soft text-ok" : "bg-sunken text-muted"}`}>{value ? "✓" : "—"}</span><div><div className="text-[13px] font-bold text-heading">{label}</div><div className="text-[11px] text-muted">{value ? new Date(String(value)).toLocaleDateString("en-IN") : "Pending"} {extra}</div></div></div>)}
          </section>
          <section className="card"><div className="eyebrow">Key dates</div>{[
            ["Booked", booking.booking_date],
            ["Manager approved", booking.manager_approved_at ? new Date(booking.manager_approved_at).toLocaleDateString("en-IN") : "—"],
            ["Accounts cleared", booking.accounts_cleared_at ? new Date(booking.accounts_cleared_at).toLocaleDateString("en-IN") : "—"],
            ["Fully paid", booking.fully_paid_at ? new Date(booking.fully_paid_at).toLocaleDateString("en-IN") : "—"],
            ["HSRP", booking.hsrp_received ? "Received" : booking.hsrp_ordered_at ? "Ordered" : "Not received"],
            ["Delivered", booking.delivered_at ? new Date(booking.delivered_at).toLocaleDateString("en-IN") : "—"],
          ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-line-soft py-2 text-xs last:border-0"><span className="text-muted">{k}</span><b className="text-heading">{v}</b></div>)}</section>
        </div>
      ) : null}
      {active === "Payments" ? (
        <section className="card"><div className="eyebrow">Add receipt reference</div>
          <form action={receiptAction} className="mt-2 grid gap-2 md:grid-cols-5">
            <input type="hidden" name="booking_id" value={booking.id} />
            <input name="reference" placeholder="Receipt ref" className="input" />
            <input name="received_on" type="date" className="input" />
            <input name="amount" inputMode="decimal" placeholder="Amount" className="input" />
            <select name="payment_mode" className="input"><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Other</option></select>
            <input name="mode_reference" placeholder="UPI / bank ref" className="input" />
            <button className="btn sm primary md:col-span-5">Add receipt</button>
          </form>
          {receiptState.error ? <p className="text-center text-xs text-danger">{receiptState.error}</p> : receiptState.ok ? <p className="toast mt-2 rounded-field bg-ok-soft px-3 py-2 text-center text-xs font-semibold text-ok" role="status">Receipt added.</p> : null}
          <div className="eyebrow mt-4">Receipt ledger · recorded externally</div><div className="tablewrap mt-3"><table><thead><tr><th>Receipt ref</th><th>Date</th><th>Amount</th><th>Mode</th><th>Status</th></tr></thead><tbody>{receipts.map((r) => <tr key={r.reference}><td><b>{r.reference}</b></td><td>{r.received_on}</td><td className="num">₹{(r.amount / 100).toLocaleString("en-IN")}</td><td>{r.payment_mode}</td><td><span className="badge green"><i />Verified</span></td></tr>)}{receipts.length === 0 ? <tr><td colSpan={5} className="py-4 text-xs text-muted">No receipts recorded yet.</td></tr> : null}</tbody></table></div></section>
      ) : null}
      {active === "Documents" ? (
        <section className="card"><div className="eyebrow">Required documents</div>{["Sales invoice", "Insurance", "Form 21", "Accessories invoice", "Passing Over"].map((d) => <div key={d} className="flex items-center gap-3 border-b border-line-soft py-3 last:border-0"><span className={`grid h-[18px] w-[18px] place-items-center rounded-full text-[10px] font-bold ${d === "Passing Over" ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok"}`}>{d === "Passing Over" ? "!" : "✓"}</span><b>{d}</b><span className="ml-auto text-[11px] text-muted">{d === "Passing Over" ? "Required" : "PDF"}</span></div>)}</section>
      ) : null}
      {active === "Workflow" ? (
        <section className="card">{STAGES.map((s) => {
          const tone = s.n < booking.stage ? "bg-ok-soft text-ok" : s.n === booking.stage ? "bg-warn-soft text-warn" : "bg-sunken text-muted";
          return <div key={s.n} className="flex items-center gap-3 border-b border-line-soft py-3 last:border-0"><span className={`grid h-[18px] w-[18px] place-items-center rounded-full text-[10px] font-bold ${tone}`}>{s.n < booking.stage ? "✓" : s.n}</span><div><div className="text-[13px] font-bold text-heading">{s.label}</div><div className="text-[11px] text-muted">{s.n === booking.stage ? "Current · " : s.n > booking.stage ? "Pending · " : ""}{s.owner}</div></div></div>;
        })}</section>
      ) : null}
      {active === "Activity" ? (
        <section className="card"><div className="log flex items-center justify-between border-b border-line-soft py-3"><div><b className="text-[13px] text-heading">Fully paid confirmed</b><div className="text-[11px] text-muted">Accounts · 16 Nov 14:06</div></div><span className="text-[11px] text-muted">16 Nov</span></div><div className="log flex items-center justify-between py-3"><div><b className="text-[13px] text-heading">Booking created</b><div className="text-[11px] text-muted">Sales · {booking.booking_date}</div></div><span className="text-[11px] text-muted">{booking.booking_date}</span></div></section>
      ) : null}
    </div>
  );
}
