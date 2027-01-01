"use client";

import React, { useMemo, useState } from "react";
import type { PublicUserRecord } from "@/lib/access-control";
import type { AnalyzedUserRow, RowStatus } from "@/app/api/v2/admin/users/analyze/route";

export interface AnalysisResponse {
  summary: {
    headline: string;
    counts: {
      total: number;
      new: number;
      existing: number;
      duplicates: number;
      invalid: number;
      withDiffs: number;
    };
    insights: string[];
  };
  rows: AnalyzedUserRow[];
}

interface BulkUserImportWizardProps {
  fileName: string;
  analysis: AnalysisResponse;
  authHeaders: Record<string, string>;
  onClose: () => void;
  onComplete: (users: PublicUserRecord[], summaryMsg: string) => void;
}

type WizardStep = 1 | 2 | 3 | 4;
type FilterKey = "all" | RowStatus;

const STEPS: Array<{ num: WizardStep; label: string }> = [
  { num: 1, label: "Analysis" },
  { num: 2, label: "Review Rows" },
  { num: 3, label: "Approval" },
  { num: 4, label: "Done" },
];

function StatusBadge({ status }: { status: RowStatus }) {
  if (status === "new") {
    return (
      <span style={{ fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, padding: "2px 8px", borderRadius: 99, background: "#dcfce7", color: "#166534", border: "1px solid #86efac" }}>
        NEW · ADD
      </span>
    );
  }
  if (status === "existing") {
    return (
      <span style={{ fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, padding: "2px 8px", borderRadius: 99, background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d" }}>
        PROTECTED · SKIP
      </span>
    );
  }
  if (status === "duplicate_in_file") {
    return (
      <span style={{ fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, padding: "2px 8px", borderRadius: 99, background: "#ffedd5", color: "#9a3412", border: "1px solid #fdba74" }}>
        DUPLICATE IN FILE
      </span>
    );
  }
  return (
    <span style={{ fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, padding: "2px 8px", borderRadius: 99, background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5" }}>
      INVALID
    </span>
  );
}

export function BulkUserImportWizard({
  fileName,
  analysis,
  authHeaders,
  onClose,
  onComplete,
}: BulkUserImportWizardProps) {
  const [step, setStep] = useState<WizardStep>(1);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [selectedNewRows, setSelectedNewRows] = useState<Set<number>>(
    () => new Set(analysis.rows.filter((r) => r.status === "new").map((r) => r.rowNumber))
  );
  const [ackNoOverwrite, setAckNoOverwrite] = useState(false);
  const [ackReviewed, setAckReviewed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<{ created: number; skipped: number; errors: string[] } | null>(null);

  const { counts } = analysis.summary;

  const newRows = useMemo(() => analysis.rows.filter((r) => r.status === "new"), [analysis.rows]);
  const chosenNewRows = useMemo(
    () => newRows.filter((r) => selectedNewRows.has(r.rowNumber)),
    [newRows, selectedNewRows]
  );

  const filteredRows = useMemo(() => {
    if (filter === "all") return analysis.rows;
    return analysis.rows.filter((r) => r.status === filter);
  }, [analysis.rows, filter]);

  function toggleRow(rowNumber: number) {
    setSelectedNewRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
  }

  function toggleAllNew(checked: boolean) {
    if (checked) setSelectedNewRows(new Set(newRows.map((r) => r.rowNumber)));
    else setSelectedNewRows(new Set());
  }

  async function handleCommit() {
    if (chosenNewRows.length === 0 || !ackNoOverwrite || !ackReviewed) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/v2/admin/users", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          bulk: chosenNewRows.map((r) => ({
            name: r.name,
            phone: r.phone,
            email: r.email,
            role: r.role,
            branch: r.branch,
            department: r.department,
            active: r.active,
            notes: r.notes,
          })),
        }),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        created?: number;
        skipped?: number;
        errors?: string[];
        error?: string;
        users?: PublicUserRecord[];
      };
      if (!res.ok || !d.ok) {
        setErrorMsg(d.error || "Import failed. Please try again.");
        setSubmitting(false);
        return;
      }
      const created = d.created || 0;
      const skipped = (d.skipped || 0) + counts.existing;
      setResult({ created, skipped, errors: d.errors || [] });
      if (d.users) {
        onComplete(
          d.users,
          `Import complete: ${created} new user${created === 1 ? "" : "s"} added, ${counts.existing} existing protected & skipped.`
        );
      }
      setStep(4);
    } catch {
      setErrorMsg("Network error while importing users.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 280 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        className="modal-card"
        style={{
          maxWidth: 960,
          width: "calc(100vw - 24px)",
          maxHeight: "90dvh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Pinned Header */}
        <div
          style={{
            padding: "12px 18px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "linear-gradient(135deg, #fff 0%, #f8fafc 100%)",
          }}
        >
          <div>
            <div style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 900, color: "#0f172a" }}>
              Smart User Excel Import Wizard
            </div>
            <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "#64748b", marginTop: 1 }}>
              File: <strong style={{ color: "#334155" }}>{fileName}</strong> · Existing records are strictly protected from overwrite
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} disabled={submitting}>
            ✕
          </button>
        </div>

        {/* Stepper Bar */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 6,
            padding: "10px 18px",
            background: "#f8fafc",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          {STEPS.map((s) => {
            const done = step > s.num;
            const active = step === s.num;
            return (
              <div
                key={s.num}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 10px",
                  borderRadius: 8,
                  background: active ? "#ffffff" : done ? "#f0fdf4" : "transparent",
                  border: active
                    ? "1.5px solid #dc2626"
                    : done
                    ? "1px solid #86efac"
                    : "1px solid #e2e8f0",
                }}
              >
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 99,
                    fontSize: "calc(11px * var(--yh-scale))",
                    fontWeight: 900,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: done ? "#16a34a" : active ? "#dc2626" : "#e2e8f0",
                    color: done || active ? "#ffffff" : "#475569",
                    flexShrink: 0,
                  }}
                >
                  {done ? "✓" : s.num}
                </span>
                <span
                  style={{
                    fontSize: "calc(12px * var(--yh-scale))",
                    fontWeight: active || done ? 800 : 600,
                    color: active ? "#0f172a" : done ? "#166534" : "#64748b",
                  }}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div style={{ padding: "14px 18px", overflowY: "auto", flex: 1, display: "grid", gap: 14, alignContent: "start" }}>
          {/* STEP 1: ANALYSIS */}
          {step === 1 && (
            <>
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: "linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)",
                  border: "1px solid #bfdbfe",
                  display: "flex",
                  gap: 12,
                  alignItems: "flex-start",
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: "#1d4ed8",
                    color: "#fff",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                  </svg>
                </div>
                <div>
                  <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 800, color: "#1d4ed8", textTransform: "uppercase", letterSpacing: 0.4 }}>
                    Smart Analysis Summary
                  </div>
                  <div style={{ fontSize: "calc(13.5px * var(--yh-scale))", fontWeight: 800, color: "#0f172a", marginTop: 2 }}>
                    {analysis.summary.headline}
                  </div>
                </div>
              </div>

              {/* KPI Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
                {[
                  { key: "new" as FilterKey, label: "New Users (Add)", val: counts.new, bg: "#f0fdf4", bd: "#86efac", fg: "#166534" },
                  { key: "existing" as FilterKey, label: "Existing (Protected)", val: counts.existing, bg: "#fffbeb", bd: "#fcd34d", fg: "#92400e" },
                  { key: "duplicate_in_file" as FilterKey, label: "Duplicates in File", val: counts.duplicates, bg: "#fff7ed", bd: "#fdba74", fg: "#9a3412" },
                  { key: "invalid" as FilterKey, label: "Invalid / Errors", val: counts.invalid, bg: "#fef2f2", bd: "#fca5a5", fg: "#991b1b" },
                ].map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => {
                      setFilter(c.key);
                      setStep(2);
                    }}
                    style={{
                      textAlign: "left",
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: c.bg,
                      border: `1.5px solid ${c.bd}`,
                      cursor: "pointer",
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 800, color: c.fg, textTransform: "uppercase" }}>
                      {c.label}
                    </span>
                    <strong style={{ fontSize: "calc(26px * var(--yh-scale))", color: c.fg, lineHeight: 1 }}>{c.val}</strong>
                    <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", color: "#475569", fontWeight: 600 }}>Click to inspect →</span>
                  </button>
                ))}
              </div>

              {/* Key Insights */}
              <div style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: "12px 14px", background: "#ffffff" }}>
                <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 800, color: "#334155", textTransform: "uppercase", marginBottom: 8 }}>
                  What We Found
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: "calc(12.5px * var(--yh-scale))", color: "#334155" }}>
                  {analysis.summary.insights.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>

              {/* Policy Note */}
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  fontSize: "calc(12px * var(--yh-scale))",
                  color: "#334155",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span style={{ fontWeight: 900, color: "#92400e", fontSize: "calc(14px * var(--yh-scale))" }}>!</span>
                <span>
                  <strong>No-Overwrite Policy:</strong> Bulk upload can only <strong>add new employees</strong>. Any row matching an existing mobile number will be shown with its differences and <strong>automatically skipped</strong>. To update an existing employee, edit them individually from the Users list.
                </span>
              </div>
            </>
          )}

          {/* STEP 2: ROW-BY-ROW REVIEW */}
          {step === 2 && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {[
                    { k: "all" as FilterKey, label: `All (${counts.total})` },
                    { k: "new" as FilterKey, label: `New (${counts.new})` },
                    { k: "existing" as FilterKey, label: `Existing (${counts.existing})` },
                    { k: "duplicate_in_file" as FilterKey, label: `Duplicates (${counts.duplicates})` },
                    { k: "invalid" as FilterKey, label: `Invalid (${counts.invalid})` },
                  ].map((t) => (
                    <button
                      key={t.k}
                      type="button"
                      className={`btn-modal ${filter === t.k ? "save" : ""}`}
                      style={{ height: 28, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 10px" }}
                      onClick={() => setFilter(t.k)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                {newRows.length > 0 && (
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={chosenNewRows.length === newRows.length}
                      onChange={(e) => toggleAllNew(e.target.checked)}
                    />
                    Select all {newRows.length} new rows ({chosenNewRows.length} selected)
                  </label>
                )}
              </div>

              <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, overflow: "hidden" }}>
                <table className="modal-table" style={{ fontSize: "calc(12px * var(--yh-scale))" }}>
                  <thead>
                    <tr>
                      <th style={{ width: 34 }}>Add</th>
                      <th style={{ width: 48 }}>Row</th>
                      <th>Status</th>
                      <th>Name &amp; Mobile</th>
                      <th>Role / Branch</th>
                      <th>Analysis / Differences</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: "center", padding: 20, color: "#64748b" }}>
                          No rows in this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((r) => {
                        const isNew = r.status === "new";
                        const checked = selectedNewRows.has(r.rowNumber);
                        return (
                          <tr key={`${r.rowNumber}-${r.phone}`} style={{ opacity: r.status === "invalid" || r.status === "duplicate_in_file" ? 0.78 : 1 }}>
                            <td>
                              {isNew ? (
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleRow(r.rowNumber)}
                                  aria-label={`Include ${r.name}`}
                                />
                              ) : (
                                <span style={{ color: "#94a3b8", fontSize: "calc(11px * var(--yh-scale))" }}>—</span>
                              )}
                            </td>
                            <td className="tabular" style={{ color: "#64748b" }}>#{r.rowNumber}</td>
                            <td><StatusBadge status={r.status} /></td>
                            <td>
                              <div style={{ fontWeight: 800, color: "#0f172a" }}>{r.name}</div>
                              <div className="tabular" style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#64748b" }}>{r.phone}</div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, color: "#334155" }}>{r.role}</div>
                              <div style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#64748b" }}>{r.branch}{r.department ? ` · ${r.department}` : ""}</div>
                            </td>
                            <td style={{ whiteSpace: "normal", minWidth: 220 }}>
                              {r.diffs.length > 0 && (
                                <div style={{ display: "grid", gap: 3, marginBottom: 4 }}>
                                  {r.diffs.map((d, di) => (
                                    <div key={di} style={{ fontSize: "calc(11px * var(--yh-scale))", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 6, padding: "2px 6px" }}>
                                      <strong>{d.field}:</strong>{" "}
                                      <span style={{ color: "#64748b" }}>{d.existingValue}</span> →{" "}
                                      <span style={{ color: "#92400e", fontWeight: 700 }}>{d.excelValue}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {r.autoNormalized.map((n, ni) => (
                                <div key={ni} style={{ fontSize: "calc(10.5px * var(--yh-scale))", color: "#1d4ed8", fontWeight: 700 }}>
                                  Auto-matched: {n}
                                </div>
                              ))}
                              {r.issues.map((iss, ii) => (
                                <div key={ii} style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#991b1b", fontWeight: 700 }}>
                                  {iss}
                                </div>
                              ))}
                              {r.warnings.map((w, wi) => (
                                <div key={wi} style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#92400e" }}>
                                  {w}
                                </div>
                              ))}
                              {r.diffs.length === 0 && r.autoNormalized.length === 0 && r.issues.length === 0 && r.warnings.length === 0 && (
                                <span style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#166534", fontWeight: 700 }}>Clean — ready to create</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* STEP 3: DISCLAIMER & APPROVAL */}
          {step === 3 && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
                <div style={{ padding: "14px", borderRadius: 12, background: "#f0fdf4", border: "1.5px solid #86efac" }}>
                  <div style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 800, color: "#166534", textTransform: "uppercase" }}>Will Create (New)</div>
                  <strong style={{ fontSize: "calc(28px * var(--yh-scale))", color: "#166534" }}>{chosenNewRows.length}</strong>
                  <div style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#166534" }}>Default password = Mobile</div>
                </div>
                <div style={{ padding: "14px", borderRadius: 12, background: "#fffbeb", border: "1.5px solid #fcd34d" }}>
                  <div style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 800, color: "#92400e", textTransform: "uppercase" }}>Will Skip (Protected)</div>
                  <strong style={{ fontSize: "calc(28px * var(--yh-scale))", color: "#92400e" }}>{counts.existing}</strong>
                  <div style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#92400e" }}>Zero records overwritten</div>
                </div>
                <div style={{ padding: "14px", borderRadius: 12, background: "#f8fafc", border: "1.5px solid #cbd5e1" }}>
                  <div style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>Will Ignore</div>
                  <strong style={{ fontSize: "calc(28px * var(--yh-scale))", color: "#334155" }}>{counts.duplicates + counts.invalid + (newRows.length - chosenNewRows.length)}</strong>
                  <div style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#64748b" }}>Dupes, invalid, or unchecked</div>
                </div>
              </div>

              {chosenNewRows.length === 0 ? (
                <div style={{ padding: "14px 16px", borderRadius: 10, background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b", fontSize: "calc(12.5px * var(--yh-scale))", fontWeight: 700 }}>
                  No new users are selected to add. Go back to Step 2 and check at least one new row, or close this wizard.
                </div>
              ) : (
                <div style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: "14px 16px", display: "grid", gap: 10, background: "#ffffff" }}>
                  <div style={{ fontSize: "calc(12px * var(--yh-scale))", fontWeight: 900, color: "#0f172a", textTransform: "uppercase" }}>
                    Admin Disclaimer &amp; Approval
                  </div>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", fontSize: "calc(12.5px * var(--yh-scale))", color: "#334155" }}>
                    <input
                      type="checkbox"
                      checked={ackNoOverwrite}
                      onChange={(e) => setAckNoOverwrite(e.target.checked)}
                      style={{ marginTop: 2 }}
                    />
                    <span>
                      I understand that <strong>existing user records will NOT be overwritten</strong> ({counts.existing} existing user{counts.existing === 1 ? "" : "s"} skipped). To modify an existing user, I will edit them individually from the Users list.
                    </span>
                  </label>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", fontSize: "calc(12.5px * var(--yh-scale))", color: "#334155" }}>
                    <input
                      type="checkbox"
                      checked={ackReviewed}
                      onChange={(e) => setAckReviewed(e.target.checked)}
                      style={{ marginTop: 2 }}
                    />
                    <span>
                      I have reviewed the <strong>{chosenNewRows.length} new user{chosenNewRows.length === 1 ? "" : "s"}</strong> and confirm their names, 10-digit mobile numbers, roles, and branches are accurate.
                    </span>
                  </label>
                </div>
              )}

              {errorMsg && (
                <div style={{ padding: "10px 12px", borderRadius: 8, background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700 }}>
                  {errorMsg}
                </div>
              )}
            </>
          )}

          {/* STEP 4: DONE */}
          {step === 4 && result && (
            <div style={{ textAlign: "center", padding: "24px 12px", display: "grid", gap: 12, justifyItems: "center" }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 99,
                  background: "#dcfce7",
                  border: "2px solid #16a34a",
                  color: "#16a34a",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "calc(26px * var(--yh-scale))",
                  fontWeight: 900,
                }}
              >
                ✓
              </div>
              <div style={{ fontSize: "calc(18px * var(--yh-scale))", fontWeight: 900, color: "#0f172a" }}>
                Import Complete
              </div>
              <div style={{ fontSize: "calc(13px * var(--yh-scale))", color: "#475569", maxWidth: 480 }}>
                Successfully added <strong>{result.created}</strong> new employee{result.created === 1 ? "" : "s"} (default password = mobile number).{" "}
                <strong>{counts.existing}</strong> existing record{counts.existing === 1 ? " was" : "s were"} protected and skipped with zero overwrites.
              </div>
              {result.errors.length > 0 && (
                <div style={{ textAlign: "left", width: "100%", maxWidth: 540, padding: "10px 14px", borderRadius: 10, background: "#fef2f2", border: "1px solid #fca5a5", fontSize: "calc(12px * var(--yh-scale))", color: "#991b1b" }}>
                  <strong>Some rows could not be saved:</strong>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                    {result.errors.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div
          style={{
            padding: "11px 18px",
            borderTop: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "#64748b" }}>
            {step < 4 ? `Step ${step} of 3 before saving` : "Finished — Users list updated live"}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {step < 4 && (
              <button type="button" className="btn-modal" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
            )}
            {step === 2 && (
              <button type="button" className="btn-modal" onClick={() => setStep(1)}>
                ← Back
              </button>
            )}
            {step === 3 && (
              <button type="button" className="btn-modal" onClick={() => setStep(2)} disabled={submitting}>
                ← Back
              </button>
            )}
            {step === 1 && (
              <button type="button" className="btn-modal save" onClick={() => setStep(2)}>
                Review Rows →
              </button>
            )}
            {step === 2 && (
              <button type="button" className="btn-modal save" onClick={() => setStep(3)}>
                Continue to Approval →
              </button>
            )}
            {step === 3 && (
              <button
                type="button"
                className="btn-modal save"
                disabled={submitting || chosenNewRows.length === 0 || !ackNoOverwrite || !ackReviewed}
                onClick={() => void handleCommit()}
                style={{
                  opacity: submitting || chosenNewRows.length === 0 || !ackNoOverwrite || !ackReviewed ? 0.5 : 1,
                }}
              >
                {submitting ? "Importing…" : `Confirm & Add ${chosenNewRows.length} New User${chosenNewRows.length === 1 ? "" : "s"}`}
              </button>
            )}
            {step === 4 && (
              <button type="button" className="btn-modal save" onClick={onClose}>
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
