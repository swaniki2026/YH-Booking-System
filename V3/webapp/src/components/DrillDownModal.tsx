"use client";

import React, { useState } from "react";
import type { BookingRecord, RtoPassingType } from "@/lib/types";
import { MODEL_MASTER, findModelMaster } from "@/lib/model-master";
import { useV2Store } from "@/lib/v2-store";
import { IconClose, IconDelete, IconUpload, IconView } from "./Icons";

export type ModalType = "customer" | "vehicle" | "payment" | "approvals" | null;

interface Props {
  type: ModalType;
  customer: BookingRecord;
  onClose: () => void;
  onSave: (updated: BookingRecord, msg: string) => void;
  onReceiptAction: (idx: number, action: "upload" | "view" | "delete") => void;
  onToast: (msg: string) => void;
}

const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

export function DrillDownModal({ type, customer, onClose, onSave, onReceiptAction, onToast }: Props) {
  const { financiers } = useV2Store();
  const [draft, setDraft] = useState<BookingRecord>(() => structuredClone(customer));
  const financierList = Object.values(financiers).filter((f) => f.active);

  if (!type) return null;

  const due = draft.pricing.reduce((s, p) => s + (Number(p.val) || 0), 0);
  const paid = draft.receipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const balance = Math.max(0, due - paid);
  const mm = findModelMaster(draft.model);

  function pullModelMaster(code: string, rtoType: RtoPassingType) {
    const entry = MODEL_MASTER[code] ?? findModelMaster(code);
    const rtoVal = rtoType === "Company" ? entry.rtoComp : rtoType === "BH" ? entry.rtoBh : entry.rtoInd;
    const priceMap = [
      entry.exShowroom,
      rtoVal,
      entry.insurance,
      entry.hypo,
      entry.std,
      entry.opt,
      entry.helmets,
      entry.ew,
      entry.rsa,
      1000,
    ];
    setDraft((prev) => ({
      ...prev,
      model: entry.code,
      rtoType,
      color: entry.colors[0].toUpperCase(),
      downPayment: entry.downpayment,
      pricing: prev.pricing.map((p, idx) => ({ ...p, val: priceMap[idx] ?? p.val })),
    }));
    onToast(`Pulled ${entry.code} (${entry.name}) · ${rtoType} RTO from Model Master`);
  }

  function handleSave() {
    if (!type) return;
    const labels: Record<Exclude<ModalType, null>, string> = {
      customer: "Customer & booking profile saved",
      vehicle: "Vehicle, Model Master & pricing saved",
      payment: "Payment & loan summary saved",
      approvals: "Vahan readiness & stage history saved",
    };
    onSave(draft, labels[type]);
    onClose();
  }

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 200 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <div className="modal-title">
            {type === "customer" && `Customer & Booking Profile · ${draft.bookingNo}`}
            {type === "vehicle" && `Vehicle, Model Master & On-Road Breakdown · ${draft.bookingNo}`}
            {type === "payment" && `Payment Summary & Full Receipts Ledger · ${draft.bookingNo}`}
            {type === "approvals" && `Vahan Readiness, RTO & Stage History · ${draft.bookingNo}`}
          </div>
          <button type="button" className="modal-close" onClick={onClose} title="Close (ESC)">
            <IconClose />
          </button>
        </div>

        <div className="modal-body">
          {type === "customer" && (
            <>
              <div className="modal-section-hdr">Booking Context</div>
              <div className="form-field">
                <label className="form-label">Booking No.</label>
                <input className="form-input tabular" value={draft.bookingNo} onChange={(e) => setDraft({ ...draft, bookingNo: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Booking Date</label>
                <input type="date" className="form-input tabular" value={draft.bookingDate} onChange={(e) => setDraft({ ...draft, bookingDate: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Branch</label>
                <input className="form-input" value={draft.branch} onChange={(e) => setDraft({ ...draft, branch: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Business Line</label>
                <input className="form-input" value={draft.businessLine} onChange={(e) => setDraft({ ...draft, businessLine: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Sales Executive</label>
                <input className="form-input" value={draft.salesExec} onChange={(e) => setDraft({ ...draft, salesExec: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Ageing (Days)</label>
                <input type="number" className="form-input tabular" value={draft.ageingDays} onChange={(e) => setDraft({ ...draft, ageingDays: Number(e.target.value) || 0 })} />
              </div>

              <div className="modal-section-hdr">Customer Identity &amp; Contact</div>
              <div className="form-field">
                <label className="form-label">First Name</label>
                <input className="form-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Middle Name</label>
                <input className="form-input" value={draft.middleName} onChange={(e) => setDraft({ ...draft, middleName: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Last Name</label>
                <input className="form-input" value={draft.lastName} onChange={(e) => setDraft({ ...draft, lastName: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Mobile Number</label>
                <input className="form-input tabular" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Email Address</label>
                <input className="form-input" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">PAN Number</label>
                <input className="form-input tabular" value={draft.pan} onChange={(e) => setDraft({ ...draft, pan: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">City</label>
                <input className="form-input" value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">PIN Code</label>
                <input className="form-input tabular" value={draft.pinCode} onChange={(e) => setDraft({ ...draft, pinCode: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Age</label>
                <input type="number" className="form-input tabular" value={draft.age} onChange={(e) => setDraft({ ...draft, age: Number(e.target.value) || 0 })} />
              </div>
              <div className="form-field span2">
                <label className="form-label">Full Address</label>
                <input className="form-input" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Nominee</label>
                <input className="form-input" value={draft.nominee} onChange={(e) => setDraft({ ...draft, nominee: e.target.value })} />
              </div>
            </>
          )}

          {type === "vehicle" && (
            <>
              <div className="modal-section-hdr">Model Master Pull (Auto-Fills Specs, RTO &amp; Pricing)</div>
              <div className="form-field span2">
                <label className="form-label">Pull from Model Master</label>
                <select
                  className="form-input"
                  value={mm.code}
                  onChange={(e) => pullModelMaster(e.target.value, draft.rtoType)}
                >
                  {Object.values(MODEL_MASTER).map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.code} — {m.name} ({m.group} · {m.cc})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">RTO Passing Type</label>
                <select
                  className="form-input"
                  value={draft.rtoType}
                  onChange={(e) => pullModelMaster(mm.code, e.target.value as RtoPassingType)}
                >
                  <option value="Individual">Individual RTO ({fmtINR(mm.rtoInd)})</option>
                  <option value="Company">RTO Company ({fmtINR(mm.rtoComp)})</option>
                  <option value="BH">RTO BH Passing ({fmtINR(mm.rtoBh)})</option>
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Group / Segment / CC</label>
                <input className="form-input" value={`${mm.group} · ${mm.segment} · ${mm.cc}`} disabled />
              </div>

              <div className="modal-section-hdr">Vehicle Specification &amp; Finance</div>
              <div className="form-field">
                <label className="form-label">Model</label>
                <input className="form-input" value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Variant</label>
                <input className="form-input" value={draft.variant} onChange={(e) => setDraft({ ...draft, variant: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Color</label>
                <input className="form-input" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Chassis No.</label>
                <input className="form-input tabular" value={draft.chassisNo} onChange={(e) => setDraft({ ...draft, chassisNo: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Engine No.</label>
                <input className="form-input tabular" value={draft.engineNo} onChange={(e) => setDraft({ ...draft, engineNo: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Key No.</label>
                <input className="form-input tabular" value={draft.keyNo} onChange={(e) => setDraft({ ...draft, keyNo: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">TCS (1% / NA) · Ceramic</label>
                <input className="form-input" value={`TCS: ${mm.tcs} · Ceramic: ₹${mm.ceramic}`} disabled />
              </div>
              <div className="form-field">
                <label className="form-label">EMI Plans (24m / 36m / 48m)</label>
                <input className="form-input tabular" value={`₹${mm.emi24} / ₹${mm.emi36} / ₹${mm.emi48}`} disabled />
              </div>
              <div className="form-field">
                <label className="form-label">Purchase Mode</label>
                <input className="form-input" value={draft.mode} onChange={(e) => setDraft({ ...draft, mode: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-field">
                <label className="form-label">Financier</label>
                <select
                  className="form-input"
                  value={draft.financier}
                  onChange={(e) => setDraft({ ...draft, financier: e.target.value })}
                >
                  <option value="">— Cash / Self Finance —</option>
                  {financierList.map((f) => (
                    <option key={f.code} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                  {draft.financier && !financierList.some((f) => f.name.toLowerCase() === draft.financier.toLowerCase()) && (
                    <option value={draft.financier}>{draft.financier}</option>
                  )}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Loan Amount (₹)</label>
                <input type="number" className="form-input tabular" value={draft.loanAmount} onChange={(e) => setDraft({ ...draft, loanAmount: Number(e.target.value) || 0 })} />
              </div>
              <div className="form-field">
                <label className="form-label">Down Payment (₹) / RTO</label>
                <div style={{ display: "flex", gap: 6 }}>
                  <input type="number" className="form-input tabular" value={draft.downPayment} onChange={(e) => setDraft({ ...draft, downPayment: Number(e.target.value) || 0 })} />
                  <input className="form-input tabular" style={{ width: 82 }} value={draft.rtoCode} onChange={(e) => setDraft({ ...draft, rtoCode: e.target.value.toUpperCase() })} />
                </div>
              </div>

              <div className="modal-section-hdr">
                <span>On-Road Price Breakdown (10 Cost Heads)</span>
                <span className="tabular" style={{ fontSize: 13.5, fontWeight: 800 }}>
                  Total On-Road: {fmtINR(due)}
                </span>
              </div>
              <div className="modal-price-grid">
                {draft.pricing.map((p, idx) => (
                  <div key={p.key} className="form-field">
                    <label className="form-label">{p.label} (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      className="form-input tabular"
                      value={p.val}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setDraft((prev) => ({
                          ...prev,
                          pricing: prev.pricing.map((item, i) => (i === idx ? { ...item, val } : item)),
                        }));
                      }}
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {type === "payment" && (
            <>
              <div className="modal-section-hdr">On-Road &amp; Loan Summary</div>
              <div className="form-field">
                <label className="form-label">Total On-Road Due</label>
                <input className="form-input tabular" value={fmtINR(due)} disabled />
              </div>
              <div className="form-field">
                <label className="form-label">Total Paid</label>
                <input className="form-input tabular" value={fmtINR(paid)} disabled />
              </div>
              <div className="form-field">
                <label className="form-label">Pending Balance</label>
                <input className="form-input tabular" value={fmtINR(balance)} disabled />
              </div>
              <div className="form-field">
                <label className="form-label">Down Payment (₹)</label>
                <input type="number" className="form-input tabular" value={draft.downPayment} onChange={(e) => setDraft({ ...draft, downPayment: Number(e.target.value) || 0 })} />
              </div>
              <div className="form-field span2">
                <label className="form-label">Loan Amount (₹)</label>
                <input type="number" className="form-input tabular" value={draft.loanAmount} onChange={(e) => setDraft({ ...draft, loanAmount: Number(e.target.value) || 0 })} />
              </div>
              <div className="form-field span2">
                <label className="form-label">Financier</label>
                <select
                  className="form-input"
                  value={draft.financier}
                  onChange={(e) => setDraft({ ...draft, financier: e.target.value })}
                >
                  <option value="">— Cash / Self Finance —</option>
                  {financierList.map((f) => (
                    <option key={f.code} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                  {draft.financier && !financierList.some((f) => f.name.toLowerCase() === draft.financier.toLowerCase()) && (
                    <option value={draft.financier}>{draft.financier}</option>
                  )}
                </select>
              </div>

              <div className="modal-section-hdr">Full Receipts Ledger (Recp 1–5)</div>
              <div className="form-field full">
                <table className="modal-table">
                  <thead>
                    <tr>
                      <th>Receipt</th>
                      <th>Date</th>
                      <th>Mode</th>
                      <th style={{ textAlign: "right" }}>Amount</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[0, 1, 2, 3, 4].map((i) => {
                      const r = customer.receipts[i];
                      return (
                        <tr key={i}>
                          <td>
                            <strong>{r ? r.label : `Recp ${i + 1}`}</strong>
                          </td>
                          <td className="tabular">{r?.date || "—"}</td>
                          <td>{r?.mode || "—"}</td>
                          <td className="tabular" style={{ textAlign: "right" }}>
                            {r ? fmtINR(r.amount) : "—"}
                          </td>
                          <td>
                            <span
                              className={`stage-pill ${r ? (r.uploaded ? "done" : "current") : "pending"}`}
                              style={{ fontSize: 11, padding: "2px 8px" }}
                            >
                              {r ? (r.uploaded ? "Uploaded" : "Pending Scan") : "Empty Slot"}
                            </span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <div className="doc-actions" style={{ justifyContent: "flex-end" }}>
                              <button
                                type="button"
                                className="icon-btn upload"
                                title={`Upload Recp ${i + 1}`}
                                onClick={() => onReceiptAction(i, "upload")}
                              >
                                <IconUpload size={18} />
                              </button>
                              {r && (
                                <>
                                  <button
                                    type="button"
                                    className="icon-btn view"
                                    title={`View Recp ${i + 1}`}
                                    onClick={() => onReceiptAction(i, "view")}
                                  >
                                    <IconView size={18} />
                                  </button>
                                  <button
                                    type="button"
                                    className="icon-btn del"
                                    title={`Delete Recp ${i + 1}`}
                                    onClick={() => onReceiptAction(i, "delete")}
                                  >
                                    <IconDelete size={18} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {type === "approvals" && (
            <>
              <div className="modal-section-hdr">Approvals, Tax &amp; HSRP</div>
              <div className="form-field">
                <label className="form-label">Passing Approver Name</label>
                <input
                  className="form-input"
                  value={draft.approvals.passingName}
                  onChange={(e) =>
                    setDraft({ ...draft, approvals: { ...draft.approvals, passingName: e.target.value } })
                  }
                />
              </div>
              <div className="form-field">
                <label className="form-label">Accounts OK (Mandatory Gate)</label>
                <input
                  className="form-input"
                  value={draft.approvals.accountsOk ? "APPROVED (Accounts ID)" : "PENDING (Accounts ID Only)"}
                  disabled
                />
              </div>
              <div className="form-field">
                <label className="form-label">Tax Payment Officer</label>
                <input
                  className="form-input"
                  value={draft.approvals.taxPressName}
                  onChange={(e) =>
                    setDraft({ ...draft, approvals: { ...draft.approvals, taxPressName: e.target.value } })
                  }
                />
              </div>
              <div className="form-field">
                <label className="form-label">RTO Code</label>
                <input
                  className="form-input tabular"
                  value={draft.rtoCode}
                  onChange={(e) => setDraft({ ...draft, rtoCode: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="form-field">
                <label className="form-label">HSRP Order Date</label>
                <input
                  type="date"
                  className="form-input tabular"
                  value={draft.approvals.hsrpOrderDate}
                  onChange={(e) =>
                    setDraft({ ...draft, approvals: { ...draft.approvals, hsrpOrderDate: e.target.value } })
                  }
                />
              </div>
              <div className="form-field">
                <label className="form-label">HSRP Received Date</label>
                <input
                  type="date"
                  className="form-input tabular"
                  value={draft.approvals.hsrpRecdDate}
                  onChange={(e) =>
                    setDraft({ ...draft, approvals: { ...draft.approvals, hsrpRecdDate: e.target.value } })
                  }
                />
              </div>
              <div className="form-field">
                <label className="form-label">Ageing (Days)</label>
                <input
                  type="number"
                  className="form-input tabular"
                  value={draft.ageingDays}
                  onChange={(e) => setDraft({ ...draft, ageingDays: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="modal-section-hdr">Stage History</div>
              <div className="form-field full">
                <label className="form-label">Milestone Timeline</label>
                <input
                  className="form-input"
                  value={draft.stageHistory}
                  onChange={(e) => setDraft({ ...draft, stageHistory: e.target.value })}
                />
              </div>
            </>
          )}
        </div>

        <div className="modal-foot">
          <span style={{ fontSize: 11.5, fontWeight: 600, color: "#475569", display: "inline-flex", alignItems: "center", gap: 10 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: "#fff", border: "1.5px solid #94A3B8", display: "inline-block" }} />
              Editable
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: "#F1F5F9", border: "1.5px dashed #CBD5E1", display: "inline-block" }} />
              Auto / Read-Only
            </span>
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn-modal" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn-modal save" onClick={handleSave}>
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
