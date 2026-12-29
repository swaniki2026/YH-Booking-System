"use client";

import { useEffect, useRef, useState } from "react";
import { useActionState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { DocumentViewer, type ViewerDocument } from "@/components/documents/document-viewer";
import {
  addPhaseComment, approveDocument, advanceActivity, completeActivity, editPhaseComment,
  uploadCockpitDocument, updateDocumentMeta, removeCockpitDocument, updateBookingDetails,
  type CockpitState,
} from "@/app/actions/cockpit";
import { compressImage } from "@/lib/compression";
import { suggestParivahanFilename, validateParivahanFilename } from "@/lib/parivahan-naming";
import { BRANCHES, BUSINESS_LINES, COMPONENTS, STAGES, type Booking } from "@/lib/types";
import { maskPhone } from "@/lib/masking";
import { ageInDays } from "@/lib/age";

const initial: CockpitState = {};
const fmtDate = (value: string) => value.slice(0, 10);
const Eye = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 12s3.6-6.5 10-6.5 10 6.5 10 6.5-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>;
const Chat = () => <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-8 8H7l-4 3 1-5a8 8 0 1 1 17-6z"/></svg>;
const cameraCapture = { capture: "environment" } as React.InputHTMLAttributes<HTMLInputElement>;

type Comment = { id: number; activity: number; text: string; author: string; created_at: string; rowKey?: string };
type StageEvent = { stage: number; action: string; createdAt: string };
type Receipt = { reference: string; received_on: string; amount_paise: number; payment_mode: string; status: string };
type DocFile = { id: string; category: string; path: string; mimeType: string; sizeBytes: number; approved: boolean; url: string; remarks?: string | null };
type Feedback = { kind: "ok" | "error" | "info"; text: string };

const DOC_CATEGORY: Record<string, string> = {
  "Booking form": "Booking form",
  "PAN card": "PAN card",
  "Aadhaar card": "Aadhaar / identity proof",
  "Electricity bill": "Electricity bill",
  "Water bill": "Water bill",
  "Chassis pencil print": "Chassis pencil print",
  "Receipt scan": "Receipt scan",
  "Sales invoice": "Sales invoice",
  "Insurance": "Insurance",
  "Form 21": "Form 21",
  "Accessories invoice": "Accessories invoice",
  "Receipt verification": "",
  "Tax payment": "Tax payment evidence",
  "Tax receipt": "Tax receipt",
  "RTO passing number": "",
  "RTO completion document": "RTO done document",
  "Accessories list": "",
  "Technician": "",
  "HSRP order": "",
  "Number plate photo": "HSRP front photo",
  "Ready for delivery": "",
  "Delivery date": "",
};

function detailRows(booking: Booking) {
  return {
    1: [
      { name: "Booking form", sub: "Signed booking form", ok: false },
      { name: "PAN card", sub: "PAN card scan", ok: Boolean(booking.pan) },
      { name: "Aadhaar card", sub: "Aadhaar card scan", ok: true },
      { name: "Electricity bill", sub: "Electricity bill", ok: false },
      { name: "Water bill", sub: "Water bill", ok: false },
      { name: "Chassis pencil print", sub: "Chassis pencil print", ok: false },
    ],
    2: [
      { name: "Receipt scan", sub: "Payment receipt scan", ok: false },
    ],
    3: [
      { name: "Receipt verification", sub: "Receipt verification", ok: Boolean(booking.accounts_cleared_at) },
      { name: "Tax payment", sub: booking.tax_doc_number ?? "Pending", ok: Boolean(booking.tax_doc_number) },
      { name: "Tax receipt", sub: booking.tax_receipt_path ? "Uploaded" : "Pending", ok: Boolean(booking.tax_receipt_path) },
    ],
    4: [
      { name: "Sales invoice", sub: "Sales invoice.pdf", ok: true },
      { name: "Insurance", sub: "Insurance.pdf", ok: true },
      { name: "Form 21", sub: "Form 21.pdf", ok: true },
      { name: "Accessories invoice", sub: "Accessories invoice.pdf", ok: true },
    ],
    5: [
      { name: "RTO passing number", sub: booking.rto_passing_number ?? "Pending", ok: Boolean(booking.rto_passing_number) },
      { name: "RTO completion document", sub: booking.rto_done_doc_path ? "Uploaded" : "Pending", ok: Boolean(booking.rto_done_doc_path) },
    ],
    6: [
      { name: "Accessories list", sub: "Accessory issue", ok: Boolean(booking.accessories_issued_at) },
      { name: "Technician", sub: booking.technician_name ?? "Pending", ok: Boolean(booking.technician_name) },
    ],
    7: [
      { name: "HSRP order", sub: booking.hsrp_order_number ?? "Pending", ok: Boolean(booking.hsrp_ordered_at) },
      { name: "Number plate photo", sub: booking.hsrp_received ? "Received" : "Pending", ok: Boolean(booking.hsrp_received) },
    ],
    8: [
      { name: "Ready for delivery", sub: "PDI + HSRP", ok: true },
      { name: "Delivery date", sub: booking.delivered_at ? fmtDate(booking.delivered_at) : "Pending", ok: Boolean(booking.delivered_at) },
    ],
  } as Record<number, { name: string; sub: string; ok: boolean }[]>;
}

export function BookingCockpit({ booking, receipts, comments, stageEvents, showContacts, isAdmin = false, documents }: {
  booking: Booking;
  receipts: Receipt[];
  comments: Comment[];
  stageEvents: StageEvent[];
  showContacts: boolean;
  isAdmin?: boolean;
  documents: DocFile[];
}) {
  const [activity, setActivity] = useState(Math.min(8, Math.max(1, booking.stage)));
  const [modal, setModal] = useState<{ title: string; body: React.ReactNode } | null>(null);
  const [viewer, setViewer] = useState<(ViewerDocument & { doc?: DocFile }) | null>(null);
  const [docHubOpen, setDocHubOpen] = useState(false);
  const [commentRow, setCommentRow] = useState<string | null>(null);
  const [uploadRow, setUploadRow] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const filesRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [commentState, commentAction] = useActionState(addPhaseComment, initial);
  const [advanceState] = useActionState(advanceActivity, initial);
  const router = useRouter();
  useEffect(() => { if (commentState.ok) router.refresh(); }, [commentState.ok, router]);
  useEffect(() => {
    if (!commentRow) return;
    const form = Array.from(document.querySelectorAll("form")).find(
      (f) => f.getClientRects().length > 0 && f.querySelector<HTMLInputElement>('input[name="row_key"]')?.value === commentRow
    );
    form?.querySelector<HTMLInputElement>('input[name="text"]')?.focus();
  }, [commentRow]);
  const rows = detailRows(booking)[activity] ?? [];
  const mine = comments.filter((c) => c.activity === activity);
  const gateCount = (detailRows(booking)[1] ?? []).filter((r) => r.ok).length;

  function findDoc(name: string) {
    const category = DOC_CATEGORY[name] || name;
    return documents.find((d) => d.category === category)
      ?? (category === "HSRP front photo" ? documents.find((d) => d.category === "HSRP back photo") : undefined);
  }
  function categoryFor(name: string) {
    return DOC_CATEGORY[name] || name;
  }

  async function call(label: string, work: () => Promise<CockpitState>, closeOnSuccess = true) {
    setBusy(true);
    setFeedback({ kind: "info", text: `${label} in progress…` });
    try {
      const result = await work();
      setFeedback(result.ok
        ? { kind: "ok", text: `${label} done.` }
        : { kind: "error", text: result.error ?? `${label} failed.` });
      if (result.ok && closeOnSuccess) setModal(null);
      if (result.ok) router.refresh();
    } catch {
      setFeedback({ kind: "error", text: `${label} failed. Try again.` });
    } finally {
      setBusy(false);
    }
  }

  async function onComplete(formData: FormData) {
    setBusy(true);
    setFeedback({ kind: "info", text: "Completing activity…" });
    try {
      const result = await completeActivity({}, formData);
      if (result.ok) { window.location.reload(); return; }
      setFeedback({ kind: "error", text: result.error ?? "Could not complete this activity." });
    } catch {
      setFeedback({ kind: "error", text: "Could not complete this activity." });
    } finally {
      setBusy(false);
    }
  }

  async function onFilePicked(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const name = uploadRow;
    event.target.value = "";
    if (!file || !name) return;
    const category = categoryFor(name);
    const check = validateParivahanFilename(file.name, category, booking.booking_number);
    if (!check.ok) {
      setFeedback({ kind: "error", text: check.error });
      setUploadRow(null);
      return;
    }
    setBusy(true);
    setFeedback({ kind: "info", text: `Compressing ${file.name}…` });
    try {
      const result = await compressImage(file, 200);
      const data = new FormData();
      data.set("booking_id", booking.id);
      data.set("category", category);
      data.set("file", result.file);
      data.set("remarks", result.detail);
      const outcome = await uploadCockpitDocument(data);
      setFeedback(outcome.ok
        ? { kind: "ok", text: `${name} uploaded · ${result.detail}` }
        : { kind: "error", text: outcome.error ?? "Upload failed." });
      if (outcome.ok) { setModal(null); router.refresh(); }
    } catch {
      setFeedback({ kind: "error", text: "Could not upload this file." });
    } finally {
      setBusy(false);
      setUploadRow(null);
    }
  }

  function openUpload(name: string) {
    setFeedback(null);
    setUploadRow(name);
    const expected = suggestParivahanFilename(categoryFor(name), booking.booking_number);
    setModal({
      title: `Upload ${name}`,
      body: <div className="upload">
        <div>Choose a working copy for <b>{name}</b>. Images are compressed to the target size; PDFs are retained as-is.</div>
        <div className="mt-2 rounded-md border border-line bg-sunken px-2.5 py-1.5 text-[11px] text-heading">
          Parivahan format required: <b>{expected}</b> (no spaces or special characters, max 50 chars)
        </div>
        <div className="uploadOpts">
          <button type="button" className="uploadBtn" disabled={busy} onClick={() => filesRef.current?.click()}>Files</button>
          <button type="button" className="uploadBtn" disabled={busy} onClick={() => cameraRef.current?.click()}>Camera</button>
          <button type="button" className="uploadBtn" disabled={busy} onClick={() => galleryRef.current?.click()}>Gallery</button>
        </div>
        <div className="small" style={{ marginTop: 6 }}>Target 200 KB · legibility floor enforced</div>
      </div>,
    });
  }

  function openEdit(name: string, doc: DocFile) {
    setFeedback(null);
    const options = Array.from(new Set([...Object.values(DOC_CATEGORY).filter(Boolean), doc.category]));
    setModal({
      title: `Edit ${name}`,
      body: <form className="space-y-2" onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        void call(`Update ${name}`, () => updateDocumentMeta(data));
      }}>
        <input type="hidden" name="booking_id" value={booking.id} />
        <input type="hidden" name="document_id" value={doc.id} />
        <label className="block text-[11px] text-muted">Category
          <select name="category" defaultValue={doc.category} className="input !min-h-0 !py-1 !text-xs">
            {options.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="block text-[11px] text-muted">Remarks
          <textarea name="remarks" defaultValue={doc.remarks ?? ""} rows={2} className="input !min-h-0 !py-1 !text-xs" />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn ghost sm" onClick={() => setModal(null)}>Cancel</button>
          <button type="submit" className="btn primary sm" disabled={busy}>Save</button>
        </div>
      </form>,
    });
  }

  function openDelete(name: string, doc: DocFile) {
    setFeedback(null);
    setModal({
      title: `Delete ${name}`,
      body: <div className="space-y-2">
        <p className="text-xs">Remove <b>{doc.category}</b> from this booking? The file stays in storage as a prior version but is no longer the current document.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn ghost sm" onClick={() => setModal(null)}>Cancel</button>
          <button type="button" className="btn primary sm" disabled={busy} onClick={() => {
            const data = new FormData();
            data.set("booking_id", booking.id);
            data.set("document_id", doc.id);
            void call(`Remove ${name}`, () => removeCockpitDocument(data));
          }}>Remove</button>
        </div>
      </div>,
    });
  }

  function openAdminEdit(section: "customer" | "booking" | "vehicle" | "finance") {
    if (!isAdmin) return;
    setFeedback(null);
    const titleMap = {
      customer: `Edit Customer Profile · ${booking.booking_number}`,
      booking: `Edit Booking Details · ${booking.booking_number}`,
      vehicle: `Edit Vehicle & RTO Details · ${booking.booking_number}`,
      finance: `Edit Finance Details · ${booking.booking_number}`,
    };
    setModal({
      title: titleMap[section],
      body: (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void call("Save booking details", () => updateBookingDetails(data));
          }}
        >
          <input type="hidden" name="booking_id" value={booking.id} />
          {section === "customer" ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="field"><label>Customer Name</label><input name="customer_name" defaultValue={booking.customer_name} required className="input" /></div>
              <div className="field"><label>Mobile (10 digits)</label><input name="customer_mobile" defaultValue={booking.customer_mobile} maxLength={10} required className="input" /></div>
              <div className="field"><label>Email</label><input name="customer_email" type="email" defaultValue={booking.customer_email ?? ""} className="input" /></div>
              <div className="field"><label>City</label><input name="city" defaultValue={booking.city ?? ""} className="input" /></div>
              <div className="field"><label>PIN Code</label><input name="pincode" defaultValue={booking.pincode ?? ""} className="input" /></div>
              <div className="field sm:col-span-2"><label>Full Address</label><input name="address" defaultValue={booking.address ?? ""} className="input" /></div>
            </div>
          ) : null}
          {section === "booking" ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="field"><label>Booking Date</label><input name="booking_date" type="date" defaultValue={booking.booking_date} className="input" /></div>
              <div className="field"><label>Branch</label><select name="branch" defaultValue={booking.branch} className="input">{BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}</select></div>
              <div className="field"><label>Business Line</label><select name="business_line" defaultValue={booking.business_line} className="input">{BUSINESS_LINES.map((l) => <option key={l} value={l}>{l}</option>)}</select></div>
            </div>
          ) : null}
          {section === "vehicle" ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="field"><label>Model</label><input name="model" defaultValue={booking.model} required className="input" /></div>
              <div className="field"><label>Colour</label><input name="colour" defaultValue={booking.colour} required className="input" /></div>
              <div className="field"><label>Full Chassis No. (VIN)</label><input name="chassis_number" maxLength={20} defaultValue={booking.chassis_number ?? ""} className="input uppercase" /></div>
              <div className="field"><label>RTO Passing No.</label><input name="rto_passing_number" defaultValue={booking.rto_passing_number ?? ""} className="input" /></div>
              <div className="field"><label>HSRP Order No.</label><input name="hsrp_order_number" defaultValue={booking.hsrp_order_number ?? ""} className="input" /></div>
            </div>
          ) : null}
          {section === "finance" ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="field"><label>Payment Mode</label><select name="finance_mode" defaultValue={booking.finance_mode ?? "cash"} className="input"><option value="cash">Cash</option><option value="finance">Finance</option></select></div>
              <div className="field"><label>Financier</label><input name="financier" defaultValue={booking.financier ?? ""} className="input" /></div>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line-soft pt-3">
            <button type="button" className="btn ghost sm" onClick={() => setModal(null)}>Cancel</button>
            <button type="submit" className="btn primary sm" disabled={busy}>{busy ? "Saving…" : "Save Changes"}</button>
          </div>
        </form>
      ),
    });
  }

  function approveDoc(name: string, doc: DocFile) {
    const data = new FormData();
    data.set("booking_id", booking.id);
    data.set("document_id", doc.id);
    void call(`Approve ${name}`, () => approveDocument({}, data), false);
  }

  function previewDoc(name: string) {
    const doc = findDoc(name);
    if (!doc) {
      setModal({ title: name, body: <p className="text-sm text-muted">No file has been uploaded for this item yet.</p> });
      return;
    }
    if (!doc.url) {
      setModal({ title: name, body: <p className="text-sm text-warn">This document is recorded but its file is missing from storage. Re-upload it to view.</p> });
      return;
    }
    setViewer({
      id: doc.id,
      name,
      url: doc.url,
      mimeType: doc.mimeType || (doc.path.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream"),
      sizeBytes: doc.sizeBytes,
      approved: doc.approved,
      remarks: doc.remarks,
      doc,
    });
  }

  function downloadDoc(name: string) {
    const doc = findDoc(name);
    if (!doc || !doc.url) {
      setModal({ title: name, body: <p className="text-sm text-warn">No file is available to download. Upload the document first.</p> });
      return;
    }
    const link = window.document.createElement("a");
    link.href = doc.url;
    link.download = doc.path.split("/").pop() || `${name}`;
    window.document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const kv = (label: string, value: string, onClick?: () => void) => (
    <div className="sc" onClick={onClick} role={onClick ? "button" : undefined}>
      <div className="l">{label}</div><div className="v">{value}</div><div className="d">Tap for details</div>
    </div>
  );

  return (
    <div className="space-y-2">
      <div className="space-y-2">
        <div className="card cockpit-bar">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><div className="text-lg font-bold text-heading num">{booking.booking_number}</div><div className="text-[10px] text-muted">{booking.branch} · {booking.business_line}</div></div>
            <div className="flex gap-2"><span className={`badge ${booking.manager_approved_at ? "green" : "grey"}`}><i />{booking.manager_approved_at ? "Manager approved" : "Awaiting approval"}</span><span className="badge red"><i />{STAGES[booking.stage - 1]?.label}</span></div>
          </div>
        </div>

        {feedback ? <div className={`rounded-lg border px-3 py-1.5 text-[11px] ${feedback.kind === "error" ? "border-brand bg-brand-soft text-brand" : feedback.kind === "ok" ? "border-ok bg-ok-soft text-ok" : "border-line bg-surface text-muted"}`} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.text}</div> : null}

        <div className="cockpit-snap">
          {kv("Customer", booking.customer_name, () => setModal({
            title: `Customer Profile · ${booking.booking_number}`,
            body: (
              <div className="space-y-3">
                {isAdmin ? <div className="flex justify-end"><button type="button" className="btn primary sm" onClick={() => openAdminEdit("customer")}>✎ Edit Customer (Admin)</button></div> : null}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Customer Name</div><div className="mt-0.5 text-sm font-bold text-heading">{booking.customer_name}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Mobile</div><div className="mt-0.5 text-sm font-bold text-heading num">{showContacts ? booking.customer_mobile : maskPhone(booking.customer_mobile)}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Email</div><div className="mt-0.5 text-sm font-semibold text-heading break-all">{showContacts && booking.customer_email ? booking.customer_email : "—"}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">PAN</div><div className="mt-0.5 font-bold text-heading num">{booking.pan ?? "—"}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">City</div><div className="mt-0.5 font-bold text-heading">{booking.city ?? "—"}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">PIN Code</div><div className="mt-0.5 font-bold text-heading num">{booking.pincode ?? "—"}</div></div>
                </div>
                <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5">
                  <div className="eyebrow">Full Address</div>
                  <div className="mt-0.5 text-xs font-medium text-heading">{booking.address ?? "—"}</div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg border border-line-soft bg-surface p-2"><div className="eyebrow">Booking No.</div><div className="mt-0.5 font-bold text-heading num">{booking.booking_number}</div></div>
                  <div className="rounded-lg border border-line-soft bg-surface p-2"><div className="eyebrow">Date</div><div className="mt-0.5 font-bold text-heading num">{booking.booking_date}</div></div>
                  <div className="rounded-lg border border-line-soft bg-surface p-2"><div className="eyebrow">Branch</div><div className="mt-0.5 font-bold text-heading">{booking.branch}</div></div>
                  <div className="rounded-lg border border-line-soft bg-surface p-2"><div className="eyebrow">Vehicle</div><div className="mt-0.5 font-bold text-heading">{booking.model} · {booking.colour}</div></div>
                </div>
              </div>
            ),
          }))}
          {kv("Booking date", booking.booking_date, () => setModal({
            title: `Booking Details · ${booking.booking_number}`,
            body: (
              <div className="space-y-3">
                {isAdmin ? <div className="flex justify-end"><button type="button" className="btn primary sm" onClick={() => openAdminEdit("booking")}>✎ Edit Booking (Admin)</button></div> : null}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Booking No.</div><div className="mt-0.5 font-bold text-heading num">{booking.booking_number}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Booking Date</div><div className="mt-0.5 font-bold text-heading num">{booking.booking_date}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Created At</div><div className="mt-0.5 font-bold text-heading num">{fmtDate(booking.created_at)}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Branch</div><div className="mt-0.5 font-bold text-heading">{booking.branch}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Business Line</div><div className="mt-0.5 font-bold text-heading">{booking.business_line}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Current Stage</div><div className="mt-0.5 font-bold text-brand">{STAGES[booking.stage - 1]?.label ?? booking.status}</div></div>
                </div>
              </div>
            ),
          }))}
          {kv("Ageing", `${ageInDays(booking.created_at)} days`, () => {
            const totalDays = ageInDays(booking.created_at);
            const sortedEvents = [...stageEvents].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            return setModal({
              title: `Workflow Progression & Ageing · ${booking.booking_number}`,
              body: (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5">
                      <div className="eyebrow">Total Ageing</div>
                      <div className="mt-0.5 text-base font-bold text-warn num">{totalDays} {totalDays === 1 ? "day" : "days"}</div>
                    </div>
                    <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5">
                      <div className="eyebrow">Booked On</div>
                      <div className="mt-0.5 font-bold text-heading num">{booking.booking_date}</div>
                    </div>
                    <div className="rounded-lg border border-line-soft bg-brand-soft/40 p-2.5">
                      <div className="eyebrow red">Current Stage</div>
                      <div className="mt-0.5 font-bold text-brand">{String(booking.stage).padStart(2, "0")} · {STAGES[booking.stage - 1]?.label}</div>
                    </div>
                    <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5">
                      <div className="eyebrow">Transitions</div>
                      <div className="mt-0.5 font-bold text-heading num">{sortedEvents.length} logged</div>
                    </div>
                  </div>

                  <div>
                    <div className="eyebrow mb-1.5">Phase-by-Phase Workflow Status</div>
                    <div className="divide-y divide-line-soft rounded-lg border border-line-soft bg-surface">
                      {STAGES.map((s) => {
                        const isDone = s.n < booking.stage;
                        const isCurrent = s.n === booking.stage;
                        const event = sortedEvents.filter((e) => e.stage === s.n).at(-1);
                        return (
                          <div key={s.n} className={`flex items-center justify-between gap-3 px-3 py-2 text-xs ${isCurrent ? "bg-brand-soft/30" : ""}`}>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${isDone ? "bg-ok text-white" : isCurrent ? "bg-brand text-white" : "bg-sunken text-muted"}`}>
                                {isDone ? "✓" : s.n}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-heading">
                                  {s.label} <span className="font-normal text-muted">· {s.owner}</span>
                                </div>
                                <div className="truncate text-[10px] text-muted">
                                  {event ? event.action : isCurrent ? "In progress — awaiting completion" : isDone ? "Completed" : "Not started"}
                                </div>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className={`badge ${isDone ? "green" : isCurrent ? "red" : "grey"}`}>
                                <i />{isDone ? "Done" : isCurrent ? "Current" : "Pending"}
                              </span>
                              <div className="mt-0.5 text-[10px] text-muted num">
                                {event ? `${fmtDate(event.createdAt)} · ${event.createdAt.slice(11, 16)}` : s.n === 1 ? `${booking.booking_date}` : "—"}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="eyebrow mb-1.5">Chronological Movement Log</div>
                    {sortedEvents.length === 0 ? (
                      <div className="rounded-lg border border-line-soft p-2.5 text-center text-muted">
                        Booking created on {booking.booking_date} — no stage transitions recorded yet.
                      </div>
                    ) : (
                      <div className="tablewrap">
                        <table>
                          <thead><tr><th>Date &amp; Time</th><th>Stage</th><th>Action</th></tr></thead>
                          <tbody>
                            {sortedEvents.map((ev, idx) => (
                              <tr key={`${ev.stage}-${ev.createdAt}-${idx}`}>
                                <td className="num">{fmtDate(ev.createdAt)} · {ev.createdAt.slice(11, 16)}</td>
                                <td><b>{String(ev.stage).padStart(2, "0")} · {STAGES[ev.stage - 1]?.label ?? `Stage ${ev.stage}`}</b></td>
                                <td>{ev.action}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ),
            });
          })}
          {kv("Vehicle", booking.model, () => setModal({
            title: `Vehicle & RTO Details · ${booking.booking_number}`,
            body: (
              <div className="space-y-3">
                {isAdmin ? <div className="flex justify-end"><button type="button" className="btn primary sm" onClick={() => openAdminEdit("vehicle")}>✎ Edit Vehicle (Admin)</button></div> : null}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Model</div><div className="mt-0.5 font-bold text-heading">{booking.model}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Colour</div><div className="mt-0.5 font-bold text-heading">{booking.colour}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Business Line</div><div className="mt-0.5 font-bold text-heading">{booking.business_line}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Chassis No. (VIN)</div><div className="mt-0.5 font-bold text-heading num">{booking.chassis_number ?? (booking.chassis_last4 ? `…${booking.chassis_last4}` : "—")}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">RTO Passing No.</div><div className="mt-0.5 font-bold text-heading num">{booking.rto_passing_number ?? "Pending"}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">HSRP Order No.</div><div className="mt-0.5 font-bold text-heading num">{booking.hsrp_order_number ?? "Pending"}</div></div>
                </div>
              </div>
            ),
          }))}
          {kv("Financier", booking.financier ?? "Cash", () => setModal({
            title: `Finance Details · ${booking.booking_number}`,
            body: (
              <div className="space-y-3">
                {isAdmin ? <div className="flex justify-end"><button type="button" className="btn primary sm" onClick={() => openAdminEdit("finance")}>✎ Edit Finance (Admin)</button></div> : null}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Payment Mode</div><div className="mt-0.5 font-bold text-heading capitalize">{booking.finance_mode ?? "cash"}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Financier</div><div className="mt-0.5 font-bold text-heading">{booking.financier ?? "—"}</div></div>
                  <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">HP Charges</div><div className="mt-0.5 font-bold text-heading num">₹{(Number(booking.totals?.hp_charge_extra ?? booking.totals?.hp_charge_paise ?? 0) / 100).toLocaleString("en-IN")}</div></div>
                </div>
              </div>
            ),
          }))}
          {kv("Pending with", STAGES[booking.stage - 1]?.owner ?? "—", () => setModal({
            title: `Current Owner · ${booking.booking_number}`,
            body: (
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Current Stage</div><div className="mt-0.5 font-bold text-heading">{STAGES[booking.stage - 1]?.label}</div></div>
                <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Owner Group</div><div className="mt-0.5 font-bold text-brand">{STAGES[booking.stage - 1]?.owner}</div></div>
              </div>
            ),
          }))}
        </div>

        <div className="pay-strip cockpit-pay">
          {[["Total due", booking.total_due], ["Verified", booking.verified], ["Outstanding", booking.outstanding], ["Receipts", String(receipts.length)], ["Status", booking.stage === 8 ? "Delivered" : "Active"]].map(([l, v]) => (
            <div className="pay-cell" key={l} onClick={() => setModal({
              title: `Financial Breakdown & Receipts · ${booking.booking_number}`,
              body: (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Total Due</div><div className="mt-0.5 text-base font-bold text-heading num">₹{booking.total_due}</div></div>
                    <div className="rounded-lg border border-line-soft bg-ok-soft/40 p-2.5"><div className="eyebrow green">Verified</div><div className="mt-0.5 text-base font-bold text-ok num">₹{booking.verified}</div></div>
                    <div className="rounded-lg border border-line-soft bg-brand-soft/40 p-2.5"><div className="eyebrow red">Outstanding</div><div className="mt-0.5 text-base font-bold text-brand num">₹{booking.outstanding}</div></div>
                    <div className="rounded-lg border border-line-soft bg-sunken/50 p-2.5"><div className="eyebrow">Receipts</div><div className="mt-0.5 text-base font-bold text-heading num">{receipts.length}</div></div>
                  </div>
                  <div>
                    <div className="eyebrow mb-1.5">Price Components</div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {COMPONENTS.map((c) => {
                        const paise = Number(booking.totals?.[c.key] ?? 0);
                        return (
                          <div key={c.key} className="rounded-lg border border-line-soft bg-surface p-2">
                            <div className="text-[10px] font-semibold text-muted">{c.label}</div>
                            <div className="mt-0.5 text-xs font-bold text-heading num">₹{(paise / 100).toLocaleString("en-IN")}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="eyebrow mb-1.5">Recorded Receipts</div>
                    {receipts.length === 0 ? (
                      <div className="rounded-lg border border-line-soft p-3 text-center text-muted">No receipts recorded yet.</div>
                    ) : (
                      <div className="tablewrap">
                        <table>
                          <thead><tr><th>Reference</th><th>Date</th><th>Mode</th><th>Amount</th><th>Status</th></tr></thead>
                          <tbody>
                            {receipts.map((r) => (
                              <tr key={r.reference}>
                                <td><b>{r.reference}</b></td>
                                <td className="num">{r.received_on}</td>
                                <td>{r.payment_mode}</td>
                                <td className="num font-bold">₹{(r.amount_paise / 100).toLocaleString("en-IN")}</td>
                                <td><span className={`badge ${r.status === "verified" ? "green" : "amber"}`}><i />{r.status}</span></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ),
            })}>
              <div className="pay-label">{l}</div><div className="pay-val num">{l === "Status" || l === "Receipts" ? v : `₹${v}`}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-1 md:grid-cols-8">
          {STAGES.map((s) => {
            const state = s.n < booking.stage ? "done" : s.n === booking.stage ? "active" : "pending";
            return <button key={s.n} onClick={() => setActivity(s.n)} className={`cockpit-act rounded-lg border p-1 text-center ${state === "done" ? "border-ok bg-ok-soft" : state === "active" ? "border-brand bg-brand-soft" : "border-line bg-surface"} ${activity === s.n ? "outline outline-2 outline-brand" : ""}`}>
              <div className="flex w-full items-center justify-center gap-1 whitespace-nowrap">
                <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold ${state === "done" ? "bg-ok text-white" : state === "active" ? "bg-brand text-white" : "bg-sunken text-muted"}`}>{state === "done" ? "✓" : s.n}</span>
                <span className="truncate text-[11px] font-bold leading-tight text-heading">{s.short}</span>
              </div>
              <div className="mt-0.5 truncate text-[9px] leading-tight text-muted">{s.owner}</div>
            </button>;
          })}
        </div>

        {activity === 1 && gateCount < 3 ? <div className="rounded-lg border border-brand bg-brand-soft p-1.5 text-[11px] font-bold text-brand">CREATE GATE · minimum 3 of 4 documents required · {gateCount} of 3 verified</div> : null}

        <section className="card !p-2">
          <button
            type="button"
            onClick={() => setDocHubOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <div>
              <h2 className="m-0 text-sm font-bold text-heading">Document Hub · Mobile &amp; Desktop</h2>
              <span className="text-[10px] text-muted">Upload from either phone or PC · Parivahan naming enforced</span>
            </div>
            <span className="btn ghost sm !h-7 !px-2.5 !text-[11px]">
              {docHubOpen ? "▴ Hide" : "▾ Show"}
            </span>
          </button>
          {docHubOpen ? <div className="mt-2 space-y-2">
            {[
              {
                group: "Mobile / Field Uploads",
                items: [
                  { name: "Booking form", label: "Booking Form", icon: "📋" },
                  { name: "Aadhaar card", label: "Aadhaar Card", icon: "🪪" },
                  { name: "PAN card", label: "PAN Card", icon: "💳" },
                  { name: "Chassis pencil print", label: "Chassis Print", icon: "🔍" },
                  { name: "Electricity bill", label: "Address Proof", icon: "🏠" },
                ],
              },
              {
                group: "Website / System Documents",
                items: [
                  { name: "Receipt scan", label: "Receipt Scan", icon: "💵" },
                  { name: "Sales invoice", label: "Sales Invoice", icon: "🧾" },
                  { name: "Insurance", label: "Insurance", icon: "🛡️" },
                  { name: "Form 21", label: "Form 21", icon: "📜" },
                  { name: "Accessories invoice", label: "Accessories Inv", icon: "🧰" },
                  { name: "RTO completion document", label: "RTO Done", icon: "✅" },
                ],
              },
            ].map((section) => {
              const uploadedCount = section.items.filter((it) => Boolean(findDoc(it.name))).length;
              return (
                <div key={section.group} className="rounded-lg border border-line bg-sunken/50 p-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-heading">{section.group}</span>
                    <span className={`text-[10px] font-bold ${uploadedCount === section.items.length ? "text-ok" : "text-muted"}`}>
                      {uploadedCount}/{section.items.length} uploaded
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-5">
                    {section.items.map((it) => {
                      const doc = findDoc(it.name);
                      const kb = doc ? Math.round(doc.sizeBytes / 1024) : null;
                      return (
                        <div
                          key={it.name}
                          className={`flex flex-col justify-between rounded-lg border bg-surface p-2 text-center ${doc?.approved ? "border-ok/60" : doc ? "border-brand/40" : "border-line"}`}
                        >
                          <div>
                            <div className="text-base leading-none">{it.icon}</div>
                            <div className="mt-1 truncate text-[11px] font-bold text-heading" title={it.label}>{it.label}</div>
                            <div className={`mt-0.5 text-[10px] font-semibold ${doc ? "text-ok" : "text-muted"}`}>
                              {kb !== null ? `${kb} KB${doc?.approved ? " ✓" : ""}` : "Not uploaded"}
                            </div>
                          </div>
                          <div className="mt-1.5 flex items-center justify-center gap-1 border-t border-line-soft pt-1.5">
                            <button type="button" className="btn ghost sm !h-6 !px-2 !text-[10px]" title="View" onClick={() => previewDoc(it.name)}><Eye /></button>
                            <button type="button" className={doc ? "btn ghost sm !h-6 !px-2 !text-[10px]" : "btn primary sm !h-6 !px-2 !text-[10px]"} title="Upload from phone or PC" disabled={busy} onClick={() => openUpload(it.name)}>↑</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div> : null}
        </section>

        <section className="card !p-2">
          <h2 className="mb-1 text-sm font-bold text-heading">{STAGES[activity - 1]?.label} · documents &amp; actions</h2>
          <div className="hidden md:block tablewrap"><table className="cockpit-table"><colgroup><col style={{width:"26%"}} /><col style={{width:"22%"}} /><col style={{width:"18%"}} /><col style={{width:"34%"}} /></colgroup><thead><tr><th>Document</th><th>Actions</th><th>Approve</th><th>Comments</th></tr></thead><tbody>
            {activity === 2 ? receipts.map((r) => {
              const receiptDocName = "Receipt scan";
              const doc = findDoc(receiptDocName);
              const rowKey = `Receipt:${r.reference}`;
              const rowComments = mine.filter((c) => c.rowKey === rowKey);
              return <tr key={r.reference}>
                <td className="doc"><b>{r.reference}</b> <span className="s">· ₹{(r.amount_paise / 100).toLocaleString("en-IN")} · {r.payment_mode} · {r.received_on} ({r.status}){doc ? ` · ${Math.round(doc.sizeBytes / 1024)} KB` : ""}</span></td>
                <td><div className="flex justify-center gap-1">
                  <button className={doc ? "btn ghost sm !px-2" : "btn primary sm !px-2"} title={doc ? "Upload replacement" : "Upload receipt scan"} disabled={busy} onClick={() => openUpload(receiptDocName)}>↑</button>
                  <button className="btn ghost sm !px-2" title="View" onClick={() => previewDoc(receiptDocName)}><Eye /></button>
                  <button className="btn ghost sm !px-2" title="Download" onClick={() => downloadDoc(receiptDocName)}>↓</button>
                  <button className="btn ghost sm !px-2" title={doc ? "Edit" : "Upload a file to edit"} disabled={!doc || busy} onClick={() => doc && openEdit(receiptDocName, doc)}>✎</button>
                  <button className="btn ghost sm !px-2" title={doc ? "Delete" : "No document to delete"} disabled={!doc || busy} onClick={() => doc && openDelete(receiptDocName, doc)}>✕</button>
                  <button className="btn ghost sm !px-2" title="Comment on this receipt" onClick={() => setCommentRow(commentRow === rowKey ? null : rowKey)}><Chat /></button>
                </div></td>
                <td>{doc ? (doc.approved
                  ? <span className="text-ok font-bold">✓ Approved</span>
                  : <button className="btn primary sm" disabled={busy} onClick={() => approveDoc(receiptDocName, doc)}>Approve</button>)
                  : <span className="text-muted">Upload first</span>}</td>
                <td className="doc-comments">
                  <div className="space-y-1">{rowComments.map((c) => <div key={c.id} className="text-[10px] text-body"><b>{c.author}:</b> {c.text}</div>)}{rowComments.length === 0 ? <span className="text-muted">—</span> : null}</div>
                  {commentRow === rowKey ? <form action={commentAction} className="mt-1 flex gap-1">
                    <input type="hidden" name="booking_id" value={booking.id} />
                    <input type="hidden" name="activity" value={activity} />
                    <input type="hidden" name="row_key" value={rowKey} />
                    <input name="text" placeholder="Comment…" className="input !min-h-0 !py-1 !text-[10px]" />
                    <button className="btn primary sm !h-7 !px-2 !text-[10px]">Add</button>
                  </form> : null}
                </td>
              </tr>;
            }) : null}
            {activity === 2 ? rows.map((r) => {
              const doc = findDoc(r.name);
              const rowComments = mine.filter((c) => c.rowKey === r.name);
              return <tr key={r.name}>
                <td className="doc"><b>{r.name}</b> <span className="s">· {doc ? `${doc.category} · ${Math.round(doc.sizeBytes / 1024)} KB` : `${r.sub} · not uploaded`}</span></td>
                <td><div className="flex justify-center gap-1">
                  <button className={doc ? "btn ghost sm !px-2" : "btn primary sm !px-2"} title={doc ? "Upload replacement" : "Upload file"} disabled={busy} onClick={() => openUpload(r.name)}>↑</button>
                  <button className="btn ghost sm !px-2" title="View" onClick={() => previewDoc(r.name)}><Eye /></button>
                  <button className="btn ghost sm !px-2" title="Download" onClick={() => downloadDoc(r.name)}>↓</button>
                  <button className="btn ghost sm !px-2" title={doc ? "Edit" : "Upload a file to edit"} disabled={!doc || busy} onClick={() => doc && openEdit(r.name, doc)}>✎</button>
                  <button className="btn ghost sm !px-2" title={doc ? "Delete" : "No document to delete"} disabled={!doc || busy} onClick={() => doc && openDelete(r.name, doc)}>✕</button>
                  <button className="btn ghost sm !px-2" title="Comment on this row" onClick={() => setCommentRow(commentRow === r.name ? null : r.name)}><Chat /></button>
                </div></td>
                <td>{doc ? (doc.approved
                  ? <span className="text-ok font-bold">✓ Approved</span>
                  : <button className="btn primary sm" disabled={busy} onClick={() => approveDoc(r.name, doc)}>Approve</button>)
                  : <span className="text-muted">Upload first</span>}</td>
                <td className="doc-comments">
                  <div className="space-y-1">{rowComments.map((c) => <div key={c.id} className="text-[10px] text-body"><b>{c.author}:</b> {c.text}</div>)}{rowComments.length === 0 ? <span className="text-muted">—</span> : null}</div>
                  {commentRow === r.name ? <form action={commentAction} className="mt-1 flex gap-1">
                    <input type="hidden" name="booking_id" value={booking.id} />
                    <input type="hidden" name="activity" value={activity} />
                    <input type="hidden" name="row_key" value={r.name} />
                    <input name="text" placeholder="Comment…" className="input !min-h-0 !py-1 !text-[10px]" />
                    <button className="btn primary sm !h-7 !px-2 !text-[10px]">Add</button>
                  </form> : null}
                </td>
              </tr>;
            }) : rows.map((r) => {
              const doc = findDoc(r.name);
              const rowComments = mine.filter((c) => c.rowKey === r.name);
              return <tr key={r.name}>
                <td className="doc"><b>{r.name}</b> <span className="s">· {doc ? `${doc.category} · ${Math.round(doc.sizeBytes / 1024)} KB` : `${r.sub} · not uploaded`}</span></td>
                <td><div className="flex justify-center gap-1">
                  <button className={doc ? "btn ghost sm !px-2" : "btn primary sm !px-2"} title={doc ? "Upload replacement" : "Upload file"} disabled={busy} onClick={() => openUpload(r.name)}>↑</button>
                  <button className="btn ghost sm !px-2" title="View" onClick={() => previewDoc(r.name)}><Eye /></button>
                  <button className="btn ghost sm !px-2" title="Download" onClick={() => downloadDoc(r.name)}>↓</button>
                  <button className="btn ghost sm !px-2" title={doc ? "Edit" : "Upload a file to edit"} disabled={!doc || busy} onClick={() => doc && openEdit(r.name, doc)}>✎</button>
                  <button className="btn ghost sm !px-2" title={doc ? "Delete" : "No document to delete"} disabled={!doc || busy} onClick={() => doc && openDelete(r.name, doc)}>✕</button>
                  <button className="btn ghost sm !px-2" title="Comment on this row" onClick={() => setCommentRow(commentRow === r.name ? null : r.name)}><Chat /></button>
                </div></td>
                <td>{doc ? (doc.approved
                  ? <span className="text-ok font-bold">✓ Approved</span>
                  : <button className="btn primary sm" disabled={busy} onClick={() => approveDoc(r.name, doc)}>Approve</button>)
                  : <span className="text-muted">Upload first</span>}</td>
                <td className="doc-comments">
                  <div className="space-y-1">{rowComments.map((c) => <div key={c.id} className="text-[10px] text-body"><b>{c.author}:</b> {c.text}</div>)}{rowComments.length === 0 ? <span className="text-muted">—</span> : null}</div>
                  {commentRow === r.name ? <form action={commentAction} className="mt-1 flex gap-1">
                    <input type="hidden" name="booking_id" value={booking.id} />
                    <input type="hidden" name="activity" value={activity} />
                    <input type="hidden" name="row_key" value={r.name} />
                    <input name="text" placeholder="Comment…" className="input !min-h-0 !py-1 !text-[10px]" />
                    <button className="btn primary sm !h-7 !px-2 !text-[10px]">Add</button>
                  </form> : null}
                </td>
              </tr>;
            })}
          </tbody></table></div>

          <div className="md:hidden space-y-2">
            {activity === 2 ? receipts.map((r) => {
              const receiptDocName = "Receipt scan";
              const doc = findDoc(receiptDocName);
              const rowKey = `Receipt:${r.reference}`;
              const rowComments = mine.filter((c) => c.rowKey === rowKey);
              return (
                <div key={r.reference} className="rounded-lg border border-line bg-surface p-2">
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-xs text-heading">{r.reference}</b>
                    <span className="text-xs font-bold num">₹{(r.amount_paise / 100).toLocaleString("en-IN")}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] text-muted">
                    <span>{r.payment_mode} · {r.received_on}</span>
                    <span>{r.status}{doc ? ` · ${Math.round(doc.sizeBytes / 1024)} KB` : ""}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1 border-t border-line-soft pt-2">
                    <button className={doc ? "btn ghost sm !px-3" : "btn primary sm !px-3"} disabled={busy} onClick={() => openUpload(receiptDocName)}>↑ Upload</button>
                    <button className="btn ghost sm !px-3" title="View" onClick={() => previewDoc(receiptDocName)}><Eye /></button>
                    <button className="btn ghost sm !px-3" title="Download" onClick={() => downloadDoc(receiptDocName)}>↓</button>
                    <button className="btn ghost sm !px-3" disabled={!doc || busy} onClick={() => doc && openEdit(receiptDocName, doc)}>✎</button>
                    <button className="btn ghost sm !px-3" disabled={!doc || busy} onClick={() => doc && openDelete(receiptDocName, doc)}>✕</button>
                    <button className="btn ghost sm !px-3" onClick={() => setCommentRow(commentRow === rowKey ? null : rowKey)}><Chat /></button>
                  </div>
                  {doc && !doc.approved ? <button className="btn primary block mt-2" disabled={busy} onClick={() => approveDoc(receiptDocName, doc)}>Approve</button> : null}
                  <div className="mt-2 space-y-1">
                    {rowComments.map((c) => <div key={c.id} className="text-[10px] text-body"><b>{c.author}:</b> {c.text}</div>)}
                    {commentRow === rowKey ? <form action={commentAction} className="flex gap-1">
                      <input type="hidden" name="booking_id" value={booking.id} />
                      <input type="hidden" name="activity" value={activity} />
                      <input type="hidden" name="row_key" value={rowKey} />
                      <input name="text" placeholder="Comment…" className="input !min-h-0 !py-1 !text-[10px]" />
                      <button className="btn primary sm !h-8 !px-2 !text-[10px]">Add</button>
                    </form> : null}
                  </div>
                </div>
              );
            }) : null}
            {(activity === 2 ? rows : rows).map((r) => {
              const doc = findDoc(r.name);
              const rowComments = mine.filter((c) => c.rowKey === r.name);
              return (
                <div key={r.name} className="rounded-lg border border-line bg-surface p-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <b className="block truncate text-xs text-heading">{r.name}</b>
                      <span className="block truncate text-[10px] text-muted">{doc ? `${doc.category} · ${Math.round(doc.sizeBytes / 1024)} KB` : `${r.sub} · not uploaded`}</span>
                    </div>
                    <span className={`shrink-0 text-[10px] font-bold ${doc?.approved ? "text-ok" : "text-muted"}`}>{doc ? (doc.approved ? "✓ Approved" : "Pending") : "Upload first"}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1 border-t border-line-soft pt-2">
                    <button className={doc ? "btn ghost sm !px-3" : "btn primary sm !px-3"} title={doc ? "Upload replacement" : "Upload file"} disabled={busy} onClick={() => openUpload(r.name)}>↑ Upload</button>
                    <button className="btn ghost sm !px-3" title="View" onClick={() => previewDoc(r.name)}><Eye /></button>
                    <button className="btn ghost sm !px-3" title="Download" onClick={() => downloadDoc(r.name)}>↓</button>
                    <button className="btn ghost sm !px-3" title={doc ? "Edit" : "Upload a file to edit"} disabled={!doc || busy} onClick={() => doc && openEdit(r.name, doc)}>✎</button>
                    <button className="btn ghost sm !px-3" title={doc ? "Delete" : "No document to delete"} disabled={!doc || busy} onClick={() => doc && openDelete(r.name, doc)}>✕</button>
                    <button className="btn ghost sm !px-3" title="Comment on this row" onClick={() => setCommentRow(commentRow === r.name ? null : r.name)}><Chat /></button>
                  </div>
                  {doc && !doc.approved ? <button className="btn primary block mt-2" disabled={busy} onClick={() => approveDoc(r.name, doc)}>Approve</button> : null}
                  <div className="mt-2 space-y-1">
                    {rowComments.map((c) => <div key={c.id} className="text-[10px] text-body"><b>{c.author}:</b> {c.text}</div>)}
                    {commentRow === r.name ? <form action={commentAction} className="flex gap-1">
                      <input type="hidden" name="booking_id" value={booking.id} />
                      <input type="hidden" name="activity" value={activity} />
                      <input type="hidden" name="row_key" value={r.name} />
                      <input name="text" placeholder="Comment…" className="input !min-h-0 !py-1 !text-[10px]" />
                      <button className="btn primary sm !h-8 !px-2 !text-[10px]">Add</button>
                    </form> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div>
        <section className="card !p-2">
          <h2 className="mb-1 text-sm font-bold text-heading">Comments · staff users</h2>
          <div className="space-y-1">{mine.filter((c) => !c.rowKey).map((c) => <div key={c.id} className="border-b border-line-soft py-1 text-xs"><b>{c.author}:</b> {c.text}<form action={editPhaseComment} className="mt-1 flex gap-1"><input type="hidden" name="id" value={c.id} /><input name="text" defaultValue={c.text} className="input !min-h-0 !py-1" /><button className="btn ghost sm">Save</button></form></div>)}{mine.filter((c) => !c.rowKey).length === 0 ? <div className="text-muted">No general comments for this activity. Row comments appear beside their document.</div> : null}</div>
          <form action={commentAction} className="mt-2 flex gap-1"><input type="hidden" name="booking_id" value={booking.id} /><input type="hidden" name="activity" value={activity} /><input name="text" placeholder="Add a comment" className="input !min-h-0" /><button className="btn primary sm">Add</button></form>
          {commentState.error ? <p className="text-danger">{commentState.error}</p> : null}
          <form action={onComplete} className="mt-2 space-y-2 border-t border-line pt-2">
            <input type="hidden" name="booking_id" value={booking.id} />
            <input type="hidden" name="activity" value={activity} />
            {activity === 1 ? <>
              <div className="field"><label>Full Chassis Number (VIN)</label><input name="chassis_number" maxLength={20} placeholder="e.g. ME4JF502LMT044821" className="input !min-h-0 uppercase" defaultValue={booking.chassis_number ?? ""} /></div>
              <div className="field"><label>Or last 4 chassis digits</label><input name="chassis_last4" maxLength={4} className="input !min-h-0" defaultValue={booking.chassis_last4 ?? ""} /></div>
            </> : null}
            {activity === 2 ? <>
              <div className="field"><label>Receipt reference</label><input name="reference" className="input !min-h-0" /></div>
              <div className="field"><label>Amount</label><input name="amount" inputMode="decimal" className="input !min-h-0" /></div>
              <div className="field"><label>Received on</label><input name="received_on" type="date" className="input !min-h-0" /></div>
              <div className="field"><label>Payment mode</label><select name="payment_mode" className="input !min-h-0"><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Other</option></select></div>
            </> : null}
            {activity === 5 ? <>
              <div className="field"><label>RTO passing number</label><input name="passing_number" className="input !min-h-0" defaultValue={booking.rto_passing_number ?? ""} /></div>
              <div className="field"><label>Passing date</label><input name="passing_date" type="date" className="input !min-h-0" /></div>
              <div className="field"><label>RTO completion document</label><input name="file" type="file" accept="application/pdf,image/*" className="input !min-h-0" /></div>
            </> : null}
            {activity === 6 ? <div className="field"><label>Technician name</label><input name="technician" className="input !min-h-0" defaultValue={booking.technician_name ?? ""} /></div> : null}
            {activity === 7 ? <div className="field"><label>HSRP order number</label><input name="hsrp_order_number" className="input !min-h-0" defaultValue={booking.hsrp_order_number ?? ""} /></div> : null}
            {activity === 8 ? <div className="field"><label>Delivery date</label><input name="delivered_on" type="date" className="input !min-h-0" /></div> : null}
            {activity === 3 ? <p className="text-[11px] text-muted">Accounts approval confirms the booking is cleared for invoicing.</p> : null}
            {activity === 4 ? <p className="text-[11px] text-muted">Ensure all four invoice documents are uploaded and approved, then continue.</p> : null}
            <button className="btn primary block">{activity === 8 ? "Mark delivered" : "Complete activity & move next"}</button>
          </form>
          {advanceState.error ? <p className="text-danger">{advanceState.error}</p> : null}
        </section>
      </div>

      <input ref={filesRef} type="file" accept="image/*,application/pdf" className="hidden" disabled={busy} onChange={onFilePicked} />
      <input ref={cameraRef} type="file" accept="image/*" {...cameraCapture} className="hidden" disabled={busy} onChange={onFilePicked} />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" disabled={busy} onChange={onFilePicked} />

      {modal ? createPortal(
        <div
          className="fixed inset-0 z-[250] flex items-start justify-center bg-[#111827]/60 p-4 pt-12 sm:items-center sm:pt-4"
          onClick={() => setModal(null)}
        >
          <div
            className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
              <h2 className="m-0 text-base font-bold text-heading">{modal.title}</h2>
              <button className="btn ghost sm" onClick={() => setModal(null)}>Close</button>
            </div>
            <div className="drill-modal overflow-y-auto p-4 text-left text-xs">{modal.body}</div>
          </div>
        </div>,
        document.body
      ) : null}
      {viewer ? (
        <DocumentViewer
          name={viewer.name}
          url={viewer.url}
          mimeType={viewer.mimeType}
          sizeBytes={viewer.sizeBytes}
          approved={viewer.approved}
          remarks={viewer.remarks}
          onApprove={viewer.doc && !viewer.approved ? () => {
            approveDoc(viewer.name, viewer.doc!);
            setViewer((prev) => (prev ? { ...prev, approved: true } : null));
          } : undefined}
          documents={documents
            .filter((d) => Boolean(d.url))
            .map((d) => ({
              id: d.id,
              name: d.category,
              url: d.url,
              mimeType: d.mimeType || (d.path.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream"),
              sizeBytes: d.sizeBytes,
              approved: d.approved,
              remarks: d.remarks,
            }))}
          onSelectDocument={(selected) => {
            const matched = documents.find((d) => d.id === selected.id);
            setViewer({ ...selected, doc: matched });
          }}
          onClose={() => setViewer(null)}
        />
      ) : null}
    </div>
  );
}
