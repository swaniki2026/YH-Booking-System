"use client";

import { useActionState } from "react";
import { CompressedUpload } from "@/components/uploads/compressed-upload";
import {
  approveForInvoice, approveManager, convertQuoteToSale, invoiceOkPdi, invoiceOkRto,
  markDelivered, markHsrpReceivedV2, placeHsrpOrder, recordAccessoryIssue,
  recordRtoPassingV2, recordTaxPaymentV2, uploadTaxReceiptV2, type ActionState,
} from "@/app/actions/amendment-actions";
import { addReceipt, rejectReceipt, submitBooking, uploadDocument, verifyReceipt } from "@/app/actions/workflow-actions";
import { STAGES } from "@/lib/types";

const initial: ActionState = {};

function ErrorLine({ state }: { state: ActionState }) {
  if (state.error) return <p className="text-center text-xs text-danger" role="alert">{state.error}</p>;
  if (state.ok) return <p className="toast mt-3 rounded-field bg-ok-soft px-3 py-2 text-center text-xs font-semibold text-ok" role="status">Saved — the workflow has been updated and the next owner notified.</p>;
  return null;
}

export function WorkScreen({ booking, receipts, documents, quotes, limits }: {
  booking: Record<string, unknown>;
  receipts: { id: string; reference: string; received_on: string; amount_paise: number; payment_mode: string; mode_reference: string | null; status: string }[];
  documents: { id: string; category: string; version: number; is_current: boolean }[];
  quotes: { id: string; quote_number: string; status: string }[];
  limits: Record<string, number>;
}) {
  const id = String(booking.id);
  const stage = Number(booking.stage);
  const number = String(booking.booking_number);
  const due = Number(booking.total_due_paise ?? 0) / 100;
  const verified = Number(booking.verified_paise ?? 0) / 100;

  const [submitState, submitAction] = useActionState(submitBooking.bind(null, id), initial);
  const [managerState, managerAction] = useActionState(approveManager, initial);
  const [invoiceState, invoiceAction] = useActionState(approveForInvoice.bind(null, id), initial);
  const [rtoOkState, rtoOkAction] = useActionState(invoiceOkRto.bind(null, id), initial);
  const [pdiOkState, pdiOkAction] = useActionState(invoiceOkPdi.bind(null, id), initial);
  const [accessoryState, accessoryAction] = useActionState(recordAccessoryIssue, initial);
  const [rtoState, rtoAction] = useActionState(recordRtoPassingV2, initial);
  const [taxState, taxAction] = useActionState(recordTaxPaymentV2, initial);
  const [receiptState, receiptAction] = useActionState(uploadTaxReceiptV2, initial);
  const [orderState, orderAction] = useActionState(placeHsrpOrder, initial);
  const [hsrpState, hsrpAction] = useActionState(markHsrpReceivedV2, initial);
  const [deliveredState, deliveredAction] = useActionState(markDelivered, initial);
  const [verifyState, verifyAction] = useActionState(verifyReceipt, initial);
  const [rejectState, rejectAction] = useActionState(rejectReceipt, initial);
  const [receiptAddState, receiptAddAction] = useActionState(addReceipt, initial);
  const [docState, docAction] = useActionState(uploadDocument, initial);
  const [quoteState, quoteAction] = useActionState(convertQuoteToSale.bind(null, {
    id: quotes[0]?.id ?? "", mobile: String(booking.customer_mobile ?? ""),
    customer_name: String(booking.customer_name ?? ""), model: booking.model ? String(booking.model) : null,
    colour: booking.colour ? String(booking.colour) : null,
  }), initial);

  return (
    <div className="space-y-3">
      <div><h1 className="m-0 text-xl font-bold text-heading">{STAGES[stage - 1]?.label}</h1><p className="mb-0 mt-1 text-xs text-muted num">{number} · {String(booking.customer_name)} · {String(booking.model)}</p></div>
      <div className="stepper">{STAGES.map((s) => <div key={s.n} className={`step ${s.n < stage ? "done" : s.n === stage ? "current" : ""}`}><span className="dot">{s.n < stage ? "✓" : s.n}</span><span className="st-label">{s.short}</span></div>)}</div>

      {stage === 1 ? (
        <>
          {quotes.length > 0 ? <section className="card"><div className="eyebrow">Old quotes found for this mobile</div><div className="mt-2 space-y-2">{quotes.map((q) => <div key={q.id} className="flex justify-between text-xs"><b>{q.quote_number}</b><span className="text-muted">{q.status}</span></div>)}</div><form action={quoteAction} className="mt-3"><button className="btn primary block">Reactivate &amp; convert to sale</button></form><ErrorLine state={quoteState} /></section> : null}
          <section className="card"><div className="eyebrow red">Next action</div><h2 className="mt-1 text-base font-bold text-heading">Submit to Sales Manager / GM</h2><p className="text-[11px] text-muted">Manager approves with the last 4 chassis digits.</p><ErrorLine state={submitState} /><form action={submitAction} className="mt-3"><button className="btn primary block">Submit for approval</button></form></section>
        </>
      ) : null}

      {stage === 2 ? (
        <section className="card"><div className="eyebrow red">Sales Manager / GM</div><h2 className="mt-1 text-base font-bold text-heading">Approve to process</h2>
          <form action={managerAction} className="mt-3 space-y-3"><input type="hidden" name="booking_id" value={id} />
            <div className="field"><label>Last 4 digits of chassis number</label><input name="chassis_last4" inputMode="numeric" maxLength={4} className="input" /></div>
            <button className="btn primary block">OK to process</button>
          </form><ErrorLine state={managerState} /></section>
      ) : null}

      {stage === 3 ? (
        <>
          <section className="card"><div className="eyebrow">Payment summary</div><div className="pay-strip mt-2">{([["Total due", due], ["Verified", verified], ["Outstanding", Math.max(0, due - verified)]] as const).map(([l, v]) => <div className="pay-cell" key={l}><div className="pay-label">{l}</div><div className="pay-val num">₹{v.toLocaleString("en-IN")}</div></div>)}</div></section>
          <section className="card"><div className="eyebrow">Receipts</div><div className="tablewrap mt-3"><table><thead><tr><th>Receipt</th><th>Date</th><th>Amount</th><th>Mode</th><th>Status</th><th></th></tr></thead><tbody>
            {receipts.map((r) => <tr key={r.id} className={r.status === "verified" ? "row-done" : "row-warn"}><td><b>{r.reference}</b><div className="text-[10px] text-muted">{r.mode_reference ?? "—"}</div></td><td>{r.received_on}</td><td className="num">₹{(r.amount_paise / 100).toLocaleString("en-IN")}</td><td>{r.payment_mode}</td><td>{r.status}</td><td>{r.status === "pending" ? <div className="flex justify-center gap-1"><form action={verifyAction}><input type="hidden" name="booking_id" value={id} /><input type="hidden" name="receipt_id" value={r.id} /><button className="btn sm primary">Verify</button></form><form action={rejectAction}><input type="hidden" name="booking_id" value={id} /><input type="hidden" name="receipt_id" value={r.id} /><button className="btn sm ghost">Reject</button></form></div> : "—"}</td></tr>)}
            {receipts.length === 0 ? <tr><td colSpan={6} className="py-4 text-xs text-muted">No receipts recorded.</td></tr> : null}
          </tbody></table></div><ErrorLine state={verifyState} /><ErrorLine state={rejectState} /></section>
          <section className="card"><form action={invoiceAction}><button className="btn primary block">OK for Invoice</button></form><ErrorLine state={invoiceState} /></section>
        </>
      ) : null}

      {stage === 4 ? (
        <>
          <section className="card"><div className="eyebrow red">Invoice &amp; Insurance</div><h2 className="mt-1 text-base font-bold text-heading">Upload invoice documents</h2>
            {["Sales invoice", "Insurance", "Form 21", "Accessories invoice"].map((cat) => <div key={cat} className="border-b border-line-soft py-3 last:border-0"><div className="mb-2 flex justify-between"><b className="text-[13px]">{cat}</b><span className="badge green"><i />{documents.find((d) => d.category === cat && d.is_current) ? "Uploaded" : "Pending"}</span></div><form action={docAction}><input type="hidden" name="booking_id" value={id} /><input type="hidden" name="category" value={cat} /><CompressedUpload name="file" accept="application/pdf,image/*" limitKb={limits[cat] ?? 250} category={cat} refHint={number} /><button className="btn sm mt-2">Upload</button></form></div>)}
            <ErrorLine state={docState} />
          </section>
          <section className="card"><div className="eyebrow">Approvals</div><div className="mt-2 flex flex-wrap gap-2"><form action={rtoOkAction}><button className="btn primary">OK for RTO</button></form><form action={pdiOkAction}><button className="btn primary">OK for PDI</button></form></div><div className="mt-2 text-[11px] text-muted">{booking.invoice_ok_rto_at ? "✓ RTO approved" : "RTO pending"} · {booking.invoice_ok_pdi_at ? "✓ PDI approved" : "PDI pending"} — both required.</div><ErrorLine state={rtoOkState} /><ErrorLine state={pdiOkState} /></section>
        </>
      ) : null}

      {stage === 5 ? (
        <section className="card"><div className="eyebrow red">Store keeper · PDI</div><h2 className="mt-1 text-base font-bold text-heading">Accessory issue</h2>
          <div className="my-2 text-xs text-muted">Check items issued against the booking and record the technician receiving the parts.</div>
          <form action={accessoryAction} className="mt-3 space-y-3"><input type="hidden" name="booking_id" value={id} />
            <div className="field"><label>Technician name</label><input name="technician_name" className="input" /></div>
            <button className="btn primary block">Mark accessories issued &amp; PDI ready</button>
          </form><ErrorLine state={accessoryState} />
        </section>
      ) : null}

      {stage === 6 ? (
        <section className="card"><div className="eyebrow red">RTO</div><h2 className="mt-1 text-base font-bold text-heading">RTO passing</h2>
          <form action={rtoAction} className="mt-3 space-y-3"><input type="hidden" name="booking_id" value={id} />
            <div className="field"><label>Passing number</label><input name="passing_number" className="input" /></div>
            <div className="field"><label>Passing date</label><input name="passing_date" type="date" className="input" /></div>
            <div className="field"><label>RTO-done document</label><CompressedUpload name="rto_done_doc" accept="application/pdf" limitKb={limits["RTO done document"] ?? 250} /></div>
            <button className="btn primary block">Proceed to tax payment</button>
          </form><ErrorLine state={rtoState} />
        </section>
      ) : null}

      {stage === 7 ? (
        <section className="card"><div className="eyebrow red">Accounts · RTO tax</div><h2 className="mt-1 text-base font-bold text-heading">Pay RTO tax</h2>
          <form action={taxAction} className="mt-3 space-y-3"><input type="hidden" name="booking_id" value={id} />
            <div className="field"><label>Tax document no.</label><input name="tax_doc_number" className="input" /></div>
            <div className="field"><label>Payment date</label><input name="tax_paid_on" type="date" className="input" /></div>
            <div className="field"><label>Amount (optional)</label><input name="tax_amount" inputMode="decimal" className="input" /></div>
            <div className="field"><label>Payment evidence</label><CompressedUpload name="tax_evidence" accept="application/pdf,image/*" limitKb={limits["Tax payment evidence"] ?? 250} /></div>
            <button className="btn primary block">Tax paid</button>
          </form><ErrorLine state={taxState} />
        </section>
      ) : null}

      {stage === 8 ? (
        <section className="card"><div className="eyebrow red">Billing</div><h2 className="mt-1 text-base font-bold text-heading">Upload tax receipt</h2>
          <form action={receiptAction} className="mt-3 space-y-3"><input type="hidden" name="booking_id" value={id} />
            <div className="field"><label>Tax receipt</label><CompressedUpload name="tax_receipt" accept="application/pdf,image/*" limitKb={limits["Tax receipt"] ?? 250} /></div>
            <button className="btn primary block">Upload &amp; proceed to HSRP</button>
          </form><ErrorLine state={receiptState} />
        </section>
      ) : null}

      {stage === 9 ? (
        <>
          <section className="card"><div className="eyebrow red">RTO · HSRP order</div><h2 className="mt-1 text-base font-bold text-heading">Place HSRP order</h2>
            <form action={orderAction} className="mt-3 space-y-3"><input type="hidden" name="booking_id" value={id} />
              <div className="field"><label>HSRP order number</label><input name="hsrp_order_number" className="input" /></div>
              <button className="btn primary block">Place order</button>
            </form><ErrorLine state={orderState} />
            <div className="mt-2 text-[11px] text-muted">{booking.hsrp_ordered_at ? `✓ Order placed ${String(booking.hsrp_order_number ?? "")}` : "Order not yet placed"}</div>
          </section>
          <section className="card"><div className="eyebrow">Plate received</div>
            <form action={hsrpAction} className="mt-3 space-y-3"><input type="hidden" name="booking_id" value={id} />
              <div className="field"><label>Front photo (optional)</label><CompressedUpload name="hsrp_front" accept="image/*" limitKb={limits["HSRP front photo"] ?? 200} /></div>
              <div className="field"><label>Back photo (optional)</label><CompressedUpload name="hsrp_back" accept="image/*" limitKb={limits["HSRP back photo"] ?? 200} /></div>
              <div className="field"><label>Comments (optional)</label><input name="hsrp_comments" className="input" /></div>
              <button className="btn primary block">Mark plate received</button>
            </form><ErrorLine state={hsrpState} />
          </section>
        </>
      ) : null}

      {stage === 10 ? (
        <section className="card"><div className="greenbox">✓ PDI · ✓ HSRP received · Vehicle Ready for Delivery</div>
          <form action={deliveredAction} className="mt-3 space-y-3"><input type="hidden" name="booking_id" value={id} />
            <div className="field"><label>Delivered on</label><input name="delivered_on" type="date" className="input" /></div>
            <button className="btn primary block">Mark Delivered</button>
          </form><ErrorLine state={deliveredState} />
        </section>
      ) : null}

      {stage === 11 ? <section className="card"><div className="greenbox">✓ Delivered on {booking.delivered_at ? new Date(String(booking.delivered_at)).toLocaleDateString("en-IN") : "—"}</div></section> : null}

      {stage === 1 ? (
        <section className="card"><div className="eyebrow">Add receipt reference</div><form action={receiptAddAction} className="mt-2 grid gap-2 md:grid-cols-5"><input type="hidden" name="booking_id" value={id} /><input name="reference" placeholder="Receipt ref" className="input" /><input name="received_on" type="date" className="input" /><input name="amount" inputMode="decimal" placeholder="Amount" className="input" /><select name="payment_mode" className="input"><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Other</option></select><input name="mode_reference" placeholder="UPI / bank ref" className="input" /><button className="btn sm primary md:col-span-5">Add receipt</button></form><ErrorLine state={receiptAddState} /></section>
      ) : null}
    </div>
  );
}
