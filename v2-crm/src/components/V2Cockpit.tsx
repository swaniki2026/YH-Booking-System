"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import type {
  AccessoryItem,
  ApprovalsState,
  BookingRecord,
  BookingType,
  DocumentItem,
  PassingTick,
  ReceiptItem,
  ReceiptMode,
  UserRole,
} from "@/lib/types";
import {
  buildDefaultAccessories,
  evaluateSmartKycAndRto,
  findModelMaster,
  formatDateDDMMYYYY,
  syncDocsForBookingType,
  todayDDMMYYYY,
} from "@/lib/model-master";
import { useV2Store } from "@/lib/v2-store";
import { DocumentVault } from "./DocumentVault";
import { DocViewerModal, type ViewerTarget } from "./DocViewerModal";
import { DrillDownModal, type ModalType } from "./DrillDownModal";
import { HondaLogoWhite } from "./HondaLogoWhite";
import { IconDelete, IconDownload, IconUpload, IconView } from "./Icons";
import { PhoneQrModal } from "./PhoneQrModal";

const STAGE_LABELS = ["Booking Created", "KYC & Receipts", "Passing & Accounts OK", "Tax & Vahan", "HSRP & Delivery"];
const fmtINR = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

function computeStageIndex(c: BookingRecord): number {
  let stage = 0;
  if (c.docs.some((d) => d.uploaded)) stage = 1;
  if (c.approvals.passingOk && c.approvals.accountsOk) stage = 2;
  if (c.approvals.accountsOk && c.approvals.taxPaid) stage = 3;
  if (c.approvals.accountsOk && c.approvals.hsrpOrdered) stage = 4;
  if (c.approvals.accountsOk && c.approvals.hsrpRecdDate) stage = 5;
  if (typeof c.overrideStage === "number") {
    const capped = c.approvals.accountsOk ? c.overrideStage : Math.min(2, c.overrideStage);
    stage = Math.max(stage, capped);
  }
  return stage;
}

export function V2Cockpit() {
  const pathname = usePathname();
  const {
    bookings: customers,
    models,
    activeIdx,
    setActiveIdx,
    role,
    setRole,
    updateBooking,
  } = useV2Store();

  const [searchQuery, setSearchQuery] = useState("");
  const [acOpen, setAcOpen] = useState(false);
  const [pricingTab, setPricingTab] = useState<"pricing" | "std" | "opt">("pricing");
  const [modalType, setModalType] = useState<ModalType>(null);
  const [viewerTarget, setViewerTarget] = useState<ViewerTarget | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const rcptFileRef = useRef<HTMLInputElement>(null);
  const [rcptUploadIdx, setRcptUploadIdx] = useState<number | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = customers[activeIdx] ?? customers[0];
  const activeDisplay = `${active.name} ${active.middleName} ${active.lastName} — ${active.phone}`;
  const accessories: AccessoryItem[] = useMemo(
    () => (active.accessories && active.accessories.length > 0 ? active.accessories : buildDefaultAccessories()),
    [active.accessories]
  );

  // Auto-fill today's date (DD-MM-YYYY) & logged-in Sales Exec if missing
  const todayStr = todayDDMMYYYY();
  useEffect(() => {
    let loggedName = "";
    try {
      loggedName = window.localStorage.getItem("yh_v2_logged_in_user_v1") || "";
    } catch {
      // Ignore storage errors
    }
    if (!active.bookingDate) {
      updateBooking(activeIdx, (prev) => ({ ...prev, bookingDate: todayStr }));
    } else if (!active.salesExec && loggedName) {
      updateBooking(activeIdx, (prev) => ({ ...prev, salesExec: loggedName }));
    }
  }, [active.bookingNo, active.bookingDate, active.salesExec, activeIdx, todayStr, updateBooking]);
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/v2/bookings");
        if (!res.ok) return;
        const data = (await res.json()) as { bookings?: BookingRecord[] };
        const latest = data.bookings?.find((b) => b.bookingNo === active.bookingNo);
        if (latest && JSON.stringify(latest.docs) !== JSON.stringify(active.docs)) {
          updateBooking(activeIdx, (prev) => ({ ...prev, docs: latest.docs }));
        }
      } catch {
        // Ignore offline polling errors
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [active.bookingNo, active.docs, activeIdx, updateBooking]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        setAcOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setAcOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function showToast(msg: string) {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 3200);
  }

  const matches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => {
        if (!q || q === activeDisplay.toLowerCase()) return true;
        const full = `${c.name} ${c.middleName} ${c.lastName}`.toLowerCase();
        return (
          full.includes(q) ||
          c.phone.includes(q) ||
          c.bookingNo.toLowerCase().includes(q) ||
          c.chassisNo.toLowerCase().includes(q)
        );
      });
  }, [customers, searchQuery, activeDisplay]);

  const stdAccTotal = useMemo(
    () => accessories.filter((a) => a.kind === "std" && a.checked && !a.foc).reduce((s, a) => s + a.amount, 0),
    [accessories]
  );
  const optAccTotal = useMemo(
    () => accessories.filter((a) => a.kind === "opt" && a.checked && !a.foc).reduce((s, a) => s + a.amount, 0),
    [accessories]
  );

  const { due, paid, balance } = useMemo(() => {
    const d = active.pricing.reduce((s, p) => {
      if (p.key === "std") return s + stdAccTotal;
      if (p.key === "opt") return s + optAccTotal;
      return s + (Number(p.val) || 0);
    }, 0);
    const p = active.receipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    return { due: d, paid: p, balance: d - p };
  }, [active.pricing, active.receipts, stdAccTotal, optAccTotal]);

  const stageIdx = useMemo(() => computeStageIndex(active), [active]);
  const kycEval = useMemo(() => evaluateSmartKycAndRto(active), [active]);
  const currentModel = useMemo(
    () => models[active.model] ?? findModelMaster(active.model),
    [models, active.model]
  );

  function patchActive(patch: Partial<BookingRecord>) {
    updateBooking(activeIdx, (prev) => ({ ...prev, ...patch }));
  }

  function handleBookingTypeChange(nextType: BookingType) {
    const isCsd = nextType === "CSD";
    const m = currentModel;
    const nextEx = isCsd && m.csdExShowroom && m.csdExShowroom > 0 ? m.csdExShowroom : m.exShowroom;
    const nextRto = isCsd ? m.rtoBh : nextType === "Corporate" ? m.rtoComp : m.rtoInd;
    const nextPassing: PassingTick = isCsd ? "BH" : active.passingType ?? "MH-12";

    const nextPricing = active.pricing.map((p) => {
      if (p.key === "ex") return { ...p, val: nextEx };
      if (p.key === "rto") return { ...p, val: nextRto };
      return p;
    });
    const nextDocs = syncDocsForBookingType(nextType, active.docs, active.chassisNo);

    patchActive({
      bookingType: nextType,
      passingType: nextPassing,
      rtoType: isCsd ? "BH" : nextType === "Corporate" ? "Company" : "Individual",
      pricing: nextPricing,
      docs: nextDocs,
    });
    showToast(
      isCsd
        ? "Defence (CSD) active: BH ticked, CSD ID added as mandatory & CSD rate loaded."
        : `Booking Type set to ${nextType}. Document Vault restructured automatically.`
    );
  }

  function handleModelChange(modelCode: string) {
    const m = models[modelCode] ?? findModelMaster(modelCode);
    const isCsd = active.bookingType === "CSD";
    const nextEx = isCsd && m.csdExShowroom && m.csdExShowroom > 0 ? m.csdExShowroom : m.exShowroom;
    const nextRto =
      active.passingType === "BH" || isCsd
        ? m.rtoBh
        : active.bookingType === "Corporate"
          ? m.rtoComp
          : m.rtoInd;

    const nextPricing = active.pricing.map((p) => {
      if (p.key === "ex") return { ...p, val: nextEx };
      if (p.key === "rto") return { ...p, val: nextRto };
      if (p.key === "ins") return { ...p, val: m.insurance };
      if (p.key === "hp") return { ...p, val: m.hypo };
      return p;
    });

    patchActive({
      model: m.code,
      businessLine: m.segment,
      color: m.colors[0] || active.color,
      pricing: nextPricing,
    });
    showToast(`Model switched to ${m.name} (${m.segment}) — top 4 pricing locked from Model Master.`);
  }

  function handlePassingChange(nextTick: PassingTick) {
    const m = currentModel;
    const nextRto = nextTick === "BH" ? m.rtoBh : active.bookingType === "Corporate" ? m.rtoComp : m.rtoInd;
    const nextPricing = active.pricing.map((p) => (p.key === "rto" ? { ...p, val: nextRto } : p));
    patchActive({
      passingType: nextTick,
      rtoCode: nextTick === "Other" ? active.passingOther || "MH" : nextTick,
      rtoType: nextTick === "BH" ? "BH" : "Individual",
      pricing: nextPricing,
    });
  }

  function handleAccessoryChange(id: string, patch: Partial<AccessoryItem>) {
    const next = accessories.map((a) => (a.id === id ? { ...a, ...patch } : a));
    const newStd = next.filter((a) => a.kind === "std" && a.checked && !a.foc).reduce((s, a) => s + a.amount, 0);
    const newOpt = next.filter((a) => a.kind === "opt" && a.checked && !a.foc).reduce((s, a) => s + a.amount, 0);
    const nextPricing = active.pricing.map((p) => {
      if (p.key === "std") return { ...p, val: newStd };
      if (p.key === "opt") return { ...p, val: newOpt };
      return p;
    });
    patchActive({ accessories: next, pricing: nextPricing });
  }

  function handleUpdateDoc(docKey: string, patch: Partial<DocumentItem>) {
    const nextDocs = active.docs.map((d) => (d.key === docKey ? { ...d, ...patch } : d));
    patchActive({ docs: nextDocs });
  }

  function handleUpdateApprovals(patch: Partial<ApprovalsState>, msg: string) {
    patchActive({ approvals: { ...active.approvals, ...patch } });
    showToast(msg);
  }

  function handleAdvanceStage() {
    if (role !== "Manager" && role !== "Admin") {
      showToast("Locked: Switch Role to Manager or Admin to override stage.");
      return;
    }
    const next = (stageIdx + 1) % 6;
    if (next > 2 && !active.approvals.accountsOk) {
      showToast("Blocked: Accounts 'OK for Passing' is mandatory before Tax & Vahan.");
      return;
    }
    patchActive({ overrideStage: next });
    showToast(`Stage updated to ${STAGE_LABELS[Math.min(4, next)]}.`);
  }

  function handleAddReceipt() {
    const nextNo = String(10246 + active.receipts.length);
    const next: ReceiptItem = {
      receiptNo: nextNo,
      label: `Recp ${active.receipts.length + 1}`,
      date: todayDDMMYYYY(),
      mode: "UPI",
      amount: 0,
      uploaded: false,
    };
    patchActive({ receipts: [...active.receipts, next] });
    showToast(`Receipt #${nextNo} added.`);
  }

  function handleReceiptChange(idx: number, patch: Partial<ReceiptItem>) {
    const next = active.receipts.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    patchActive({ receipts: next });
  }

  function handleDeleteReceipt(idx: number) {
    const next = active.receipts.filter((_, i) => i !== idx);
    patchActive({ receipts: next });
    showToast("Receipt row removed.");
  }

  const navLinks = [
    { href: "/", label: "Cockpit" },
    { href: "/home", label: "Home" },
    { href: "/queue", label: "Work Queue" },
    { href: "/bookings", label: "Bookings" },
    { href: "/reports", label: "Reports" },
    { href: "/admin", label: "Admin" },
  ];

  return (
    <div className="m6-shell">
      {/* TOP RED BAR (EXACT MOCK 6A) */}
      <header className="m6-topbar">
        <div className="m6-brand-lockup">
          <HondaLogoWhite />
          <div className="m6-brand-sep" />
          <span className="m6-brand-title">YH Booking System</span>
        </div>

        <Link href="/bookings/new" className="m6-btn-new-booking">
          <svg style={{ width: 15, height: 15 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
          New Booking
        </Link>

        <div className="m6-search-wrap" ref={searchWrapRef}>
          <span className="m6-search-ico">
            <svg style={{ width: 15, height: 15 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </span>
          <input
            ref={searchRef}
            value={searchQuery}
            placeholder="Search for customer or phone number"
            onFocus={() => setAcOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setAcOpen(true);
            }}
          />
          <span className="m6-kbd-chip">⌘ K</span>

          {acOpen && (
            <div
              style={{
                position: "absolute",
                top: 40,
                left: 0,
                right: 0,
                background: "#fff",
                border: "1px solid #cbd5e1",
                borderRadius: 12,
                boxShadow: "0 14px 32px rgba(15,23,42,0.18)",
                zIndex: 60,
                maxHeight: 260,
                overflowY: "auto",
              }}
            >
              {matches.map(({ c, idx }) => (
                <button
                  key={c.bookingNo}
                  type="button"
                  onClick={() => {
                    setActiveIdx(idx);
                    setSearchQuery("");
                    setAcOpen(false);
                  }}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "9px 12px",
                    border: "none",
                    borderBottom: "1px solid #f1f5f9",
                    background: idx === activeIdx ? "#fff5f5" : "#fff",
                    cursor: "pointer",
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 12.5,
                    color: "#0f172a",
                  }}
                >
                  <span>
                    <strong>
                      {c.name} {c.lastName}
                    </strong>{" "}
                    · {c.phone}
                  </span>
                  <span style={{ color: "#64748b", fontSize: 11.5 }}>{c.bookingNo}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="m6-topbar-right">
          <select
            className="m6-role-select"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            aria-label="Switch Role"
          >
            <option value="Admin">Role: Admin</option>
            <option value="Manager">Role: Manager</option>
            <option value="Accounts">Role: Accounts</option>
            <option value="Staff">Role: Staff</option>
          </select>
          <span className="m6-status-ext">
            Vahan Ext. Connected <span className="m6-dot-green" />
          </span>
          <Link href="/profile" className="m6-avatar-btn" title="Profile">
            <svg style={{ width: 16, height: 16 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </Link>
        </div>
      </header>

      {/* WHITE SUBNAV */}
      <nav className="m6-subnav" aria-label="Primary Navigation">
        {navLinks.map((n) => (
          <Link key={n.href} href={n.href} className={pathname === n.href ? "active" : ""}>
            {n.label}
          </Link>
        ))}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 14 }}>
          <button type="button" className="m6-btn-mgr-override" onClick={handleAdvanceStage}>
            <svg style={{ width: 14, height: 14 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            Manager Override · Advance Stage
          </button>
          <Link href="/login">Switch Account</Link>
        </div>
      </nav>

      {/* 2-PANE WORKSPACE: LEFT (STAGE + 2 COLS) | RIGHT (FULL-HEIGHT DOCUMENT VAULT) */}
      <main className="m6-workspace-ext">
        <div className="m6-left-pane">
          <div className="m6-stage-inline">
            <Link href="/bookings" className="m6-back-circle" title="All Bookings">
              <svg style={{ width: 14, height: 14 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
            </Link>
            {STAGE_LABELS.map((lbl, idx) => {
              const cls = idx < stageIdx ? "done" : idx === stageIdx ? "active" : "";
              return (
                <React.Fragment key={lbl}>
                  <span className={`m6-stage-pill ${cls}`}>
                    {idx < stageIdx ? "✓ " : idx === stageIdx ? "● " : ""}
                    {lbl}
                  </span>
                  {idx < STAGE_LABELS.length - 1 && <span style={{ color: "#94a3b8" }}>›</span>}
                </React.Fragment>
              );
            })}
          </div>

          <div className="m6-left-grid">
        {/* COLUMN 1: CUSTOMER DETAILS + ON-ROAD PRICING */}
        <div className="m6-col-stack">
          <section className="m6-card">
            <div className="m6-card-hd">
              <div className="m6-card-title-grp">
                <span className="m6-red-ico-badge">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                Customer Details
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <select
                  value={active.bookingType ?? "Normal"}
                  onChange={(e) => handleBookingTypeChange(e.target.value as BookingType)}
                  style={{
                    height: 24,
                    border: "1px solid #cbd5e1",
                    borderRadius: 999,
                    padding: "0 8px",
                    fontSize: 11,
                    fontWeight: 600,
                    background: "#f8fafc",
                  }}
                >
                  <option value="Normal">Normal Booking</option>
                  <option value="CSD">Defence (CSD)</option>
                  <option value="Corporate">Corporate</option>
                  <option value="Exchange">Exchange</option>
                </select>
                <span className="m6-pill-tag">{active.bookingNo}</span>
              </div>
            </div>
            <div className="m6-info-grid">
              <div className="m6-ifld m6-s2">
                <label>First Name</label>
                <input value={active.name} onChange={(e) => patchActive({ name: e.target.value.toUpperCase() })} />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Middle Name</label>
                <input value={active.middleName} onChange={(e) => patchActive({ middleName: e.target.value.toUpperCase() })} />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Last Name</label>
                <input value={active.lastName} onChange={(e) => patchActive({ lastName: e.target.value.toUpperCase() })} />
              </div>

              <div className="m6-ifld m6-s2">
                <label>Date</label>
                <input
                  value={formatDateDDMMYYYY(active.bookingDate) || todayStr}
                  placeholder="DD-MM-YYYY"
                  onChange={(e) => patchActive({ bookingDate: e.target.value })}
                />
              </div>
              <div className="m6-ifld m6-s3">
                <label>Mobile No.</label>
                <input value={active.phone} onChange={(e) => patchActive({ phone: e.target.value })} />
              </div>
              <div className="m6-ifld m6-s1">
                <label>Age</label>
                <input
                  type="number"
                  value={active.age}
                  onChange={(e) => patchActive({ age: Number(e.target.value) || 0 })}
                />
              </div>

              <div className="m6-ifld m6-s4">
                <label>Address</label>
                <input value={active.address} onChange={(e) => patchActive({ address: e.target.value })} />
              </div>
              <div className="m6-ifld m6-s2">
                <label>PIN Code</label>
                <input value={active.pinCode} onChange={(e) => patchActive({ pinCode: e.target.value })} />
              </div>

              <div className="m6-ifld m6-s2">
                <label>PAN No.</label>
                <input value={active.pan} onChange={(e) => patchActive({ pan: e.target.value.toUpperCase() })} />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Sales Exec</label>
                <input value={active.salesExec} onChange={(e) => patchActive({ salesExec: e.target.value })} />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Wait (Approx)</label>
                <input
                  value={active.waitingPeriod ?? "7 days"}
                  onChange={(e) => patchActive({ waitingPeriod: e.target.value })}
                  placeholder="e.g. 7 days"
                />
              </div>
            </div>
          </section>

          <section className="m6-card" style={{ flex: 1 }}>
            <div className="m6-card-hd">
              <div className="m6-card-title-grp">
                <span className="m6-red-ico-badge">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M6 3h12" />
                    <path d="M6 8h12" />
                    <path d="m6 13 8.5 8" />
                    <path d="M6 13h3" />
                    <path d="M9 13c6.667 0 6.667-10 0-10" />
                  </svg>
                </span>
                On-Road Pricing
              </div>
              <span className={`m6-pill-tag ${active.bookingType === "CSD" ? "m6-pill-amber" : ""}`}>
                {active.bookingType === "CSD" ? "Defence (CSD) Rate" : "Standard Rate"}
              </span>
            </div>

            <div className="m6-pricing-tabs">
              <button
                type="button"
                className={`m6-ptab-btn ${pricingTab === "pricing" ? "active" : ""}`}
                onClick={() => setPricingTab("pricing")}
              >
                Pricing Table ({active.pricing.length})
              </button>
              <button
                type="button"
                className={`m6-ptab-btn ${pricingTab === "std" ? "active" : ""}`}
                onClick={() => setPricingTab("std")}
              >
                Standard Acc ({accessories.filter((a) => a.kind === "std").length})
              </button>
              <button
                type="button"
                className={`m6-ptab-btn ${pricingTab === "opt" ? "active" : ""}`}
                onClick={() => setPricingTab("opt")}
              >
                Optional Acc ({accessories.filter((a) => a.kind === "opt").length})
              </button>
            </div>

            <div className="m6-scroll-body">
              {pricingTab === "pricing" &&
                active.pricing.map((p, idx) => {
                  const isLockedTop4 = idx < 4;
                  const val = p.key === "std" ? stdAccTotal : p.key === "opt" ? optAccTotal : p.val;
                  return (
                    <div key={p.key} className="m6-prow">
                      <span className="num">{idx + 1}</span>
                      <span>{p.label}</span>
                      {isLockedTop4 ? (
                        <span className="src-tag">🔒 Master</span>
                      ) : p.key === "std" ? (
                        <span className="src-tag">Tab 2</span>
                      ) : p.key === "opt" ? (
                        <span className="src-tag">Tab 3</span>
                      ) : (
                        <span />
                      )}
                      <input
                        type="number"
                        value={val}
                        readOnly={isLockedTop4}
                        onChange={(e) => {
                          if (isLockedTop4) return;
                          const nextVal = Number(e.target.value) || 0;
                          const nextPricing = active.pricing.map((item) =>
                            item.key === p.key ? { ...item, val: nextVal } : item
                          );
                          patchActive({ pricing: nextPricing });
                        }}
                      />
                    </div>
                  );
                })}

              {pricingTab === "std" &&
                accessories
                  .filter((a) => a.kind === "std")
                  .map((a) => (
                    <div key={a.id} className="m6-acc-row">
                      <input
                        type="checkbox"
                        checked={a.checked}
                        onChange={(e) => handleAccessoryChange(a.id, { checked: e.target.checked })}
                      />
                      <span>{a.name}</span>
                      <input
                        className="val"
                        type="number"
                        value={a.amount}
                        onChange={(e) => handleAccessoryChange(a.id, { amount: Number(e.target.value) || 0 })}
                      />
                      <button
                        type="button"
                        className={`m6-foc-btn ${a.foc ? "on" : ""}`}
                        onClick={() => handleAccessoryChange(a.id, { foc: !a.foc })}
                      >
                        FOC
                      </button>
                    </div>
                  ))}

              {pricingTab === "opt" &&
                accessories
                  .filter((a) => a.kind === "opt")
                  .map((a) => (
                    <div key={a.id} className="m6-acc-row">
                      <input
                        type="checkbox"
                        checked={a.checked}
                        onChange={(e) => handleAccessoryChange(a.id, { checked: e.target.checked })}
                      />
                      <span>{a.name}</span>
                      <input
                        className="val"
                        type="number"
                        value={a.amount}
                        onChange={(e) => handleAccessoryChange(a.id, { amount: Number(e.target.value) || 0 })}
                      />
                      <button
                        type="button"
                        className={`m6-foc-btn ${a.foc ? "on" : ""}`}
                        onClick={() => handleAccessoryChange(a.id, { foc: !a.foc })}
                      >
                        FOC
                      </button>
                    </div>
                  ))}
            </div>

            <div className="m6-pricing-ft">
              <span style={{ color: "#475569", fontWeight: 500 }}>
                Std: <strong>{fmtINR(stdAccTotal)}</strong> · Opt: <strong>{fmtINR(optAccTotal)}</strong>
              </span>
              <span className="m6-total-dr">TOTAL DR: {fmtINR(due)}</span>
            </div>
          </section>
        </div>

        {/* COLUMN 2: VEHICLE DETAILS + RECEIPTS LEDGER + APPROVALS */}
        <div className="m6-col-stack">
          <section className="m6-card">
            <div className="m6-card-hd">
              <div className="m6-card-title-grp">
                <span className="m6-red-ico-badge">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <circle cx="5.5" cy="17.5" r="3.5" />
                    <circle cx="18.5" cy="17.5" r="3.5" />
                    <path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2" />
                  </svg>
                </span>
                Vehicle Details
              </div>
              <span className="m6-pill-tag m6-pill-green">✓ Allotted · {currentModel.segment}</span>
            </div>
            <div className="m6-info-grid">
              <div className="m6-ifld m6-s3">
                <label>Model</label>
                <select value={currentModel.code} onChange={(e) => handleModelChange(e.target.value)}>
                  {Object.values(models).map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.name} ({m.cc})
                    </option>
                  ))}
                </select>
              </div>
              <div className="m6-ifld m6-s3">
                <label>Variant / Division</label>
                <input value={active.variant} onChange={(e) => patchActive({ variant: e.target.value })} />
              </div>

              <div className="m6-ifld m6-s2">
                <label>Colour</label>
                <select value={active.color} onChange={(e) => patchActive({ color: e.target.value })}>
                  {currentModel.colors.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
              <div className="m6-ifld m6-s2">
                <label>Branch / Regn.</label>
                <input value={active.branch} onChange={(e) => patchActive({ branch: e.target.value })} />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Allot No / Date</label>
                <input value={active.allotNoDate ?? "231234"} onChange={(e) => patchActive({ allotNoDate: e.target.value })} />
              </div>

              <div className="m6-ifld m6-s3">
                <label>Engine No.</label>
                <input value={active.engineNo} onChange={(e) => patchActive({ engineNo: e.target.value.toUpperCase() })} />
              </div>
              <div className="m6-ifld m6-s3">
                <label>Frame / Chassis No.</label>
                <input value={active.chassisNo} onChange={(e) => patchActive({ chassisNo: e.target.value.toUpperCase() })} />
              </div>

              <div className="m6-hp-footer-row">
                <span style={{ fontSize: 11, color: "#334155", fontWeight: 700 }}>HP with</span>
                <input
                  className="m6-hp-inp"
                  value={active.financier}
                  onChange={(e) => patchActive({ financier: e.target.value.toUpperCase() })}
                  placeholder="Financier name"
                />
                {(["MH-12", "BH", "MH-14", "Other"] as PassingTick[]).map((pt) => (
                  <label key={pt} className="m6-chk-inline">
                    <input
                      type="radio"
                      name={`passing_${active.bookingNo}`}
                      checked={(active.passingType ?? "MH-12") === pt}
                      onChange={() => handlePassingChange(pt)}
                    />
                    {pt}
                  </label>
                ))}
                {active.passingType === "Other" && (
                  <input
                    style={{ width: 64, height: 23, border: "1px solid #cbd5e1", borderRadius: 5, padding: "0 5px", fontSize: 11 }}
                    value={active.passingOther ?? ""}
                    placeholder="RTO"
                    onChange={(e) => patchActive({ passingOther: e.target.value.toUpperCase(), rtoCode: e.target.value.toUpperCase() })}
                  />
                )}
              </div>
            </div>
          </section>

          {/* RECEIPTS LEDGER (UNLIMITED SCROLLABLE) */}
          <section className="m6-card" style={{ flex: 1 }}>
            <div className="m6-card-hd">
              <div className="m6-card-title-grp">
                <span className="m6-red-ico-badge">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                    <path d="M8 7h8" />
                    <path d="M8 11h8" />
                    <path d="M8 15h4" />
                  </svg>
                </span>
                Receipts Ledger <span style={{ color: "#64748b", fontWeight: 500 }}>{active.receipts.length} / ∞</span>
              </div>
              <button type="button" className="m6-pill-tag m6-pill-red-soft" onClick={handleAddReceipt}>
                + Add Receipt
              </button>
            </div>

            <input
              ref={rcptFileRef}
              type="file"
              accept="image/*,application/pdf"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file || rcptUploadIdx === null) return;
                const reader = new FileReader();
                reader.onload = () => {
                  handleReceiptChange(rcptUploadIdx, {
                    uploaded: true,
                    sizeKB: Math.max(1, Math.round(file.size / 1024)),
                    dataUrl: String(reader.result || ""),
                  });
                  showToast("Receipt copy attached.");
                };
                reader.readAsDataURL(file);
              }}
            />

            <div className="m6-scroll-body" style={{ padding: "5px 12px" }}>
              <table className="m6-rcpt-table">
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Date</th>
                    <th>Mode</th>
                    <th>Amount</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {active.receipts.map((r, idx) => (
                    <tr key={`${r.label}_${idx}`}>
                      <td>
                        <input
                          value={r.receiptNo ?? r.label}
                          style={{ width: 66 }}
                          onChange={(e) => handleReceiptChange(idx, { receiptNo: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          value={formatDateDDMMYYYY(r.date)}
                          placeholder="DD-MM-YYYY"
                          style={{ width: 82 }}
                          onChange={(e) => handleReceiptChange(idx, { date: e.target.value })}
                        />
                      </td>
                      <td>
                        <select
                          value={r.mode}
                          onChange={(e) => handleReceiptChange(idx, { mode: e.target.value as ReceiptMode })}
                        >
                          <option value="Online">Online</option>
                          <option value="UPI">UPI</option>
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                          <option value="Financier">Financier</option>
                          <option value="JV">JV</option>
                          <option value="Cheque">Cheque</option>
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          value={r.amount}
                          style={{ width: 74, textAlign: "right" }}
                          onChange={(e) => handleReceiptChange(idx, { amount: Number(e.target.value) || 0 })}
                        />
                      </td>
                      <td>
                        <div className="m6-act-grp">
                          <button
                            type="button"
                            className="m6-ico-btn"
                            title="View"
                            onClick={() =>
                              setViewerTarget({
                                title: `Receipt ${r.receiptNo ?? r.label}`,
                                filename: `RECEIPT_${r.receiptNo ?? idx + 1}.pdf`,
                                uploaded: r.uploaded,
                                sizeKB: r.sizeKB ?? 120,
                                subtitle: `${r.date} · ${r.mode} · ${fmtINR(r.amount)}`,
                                dataUrl: r.dataUrl,
                              })
                            }
                          >
                            <IconView />
                          </button>
                          <button
                            type="button"
                            className="m6-ico-btn"
                            title="Download"
                            onClick={() => showToast(`Receipt ${r.receiptNo ?? r.label} ready.`)}
                          >
                            <IconDownload />
                          </button>
                          <button
                            type="button"
                            className="m6-ico-btn"
                            title="Upload"
                            onClick={() => {
                              setRcptUploadIdx(idx);
                              rcptFileRef.current?.click();
                            }}
                          >
                            <IconUpload />
                          </button>
                          <button
                            type="button"
                            className="m6-ico-btn"
                            title="Delete"
                            onClick={() => handleDeleteReceipt(idx)}
                          >
                            <IconDelete />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="m6-rcpt-ft">
              <span style={{ color: "#15803d" }}>Paid: {fmtINR(paid)}</span>
              <span>Balance: {fmtINR(balance)}</span>
            </div>
          </section>

          {/* APPROVALS, TAX & HSRP CONTROL */}
          <section className="m6-card">
            <div className="m6-card-hd">
              <div className="m6-card-title-grp">
                <span className="m6-red-ico-badge">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </span>
                Approvals, Tax &amp; HSRP Control
              </div>
              <button
                type="button"
                className="m6-pill-tag"
                style={{ cursor: "pointer" }}
                onClick={() => setModalType("approvals")}
              >
                Vahan Readiness
              </button>
            </div>
            <div className="m6-app-list">
              <div className="m6-app-row">
                <span>Ok for Passing</span>
                <button
                  type="button"
                  className={active.approvals.passingOk ? "m6-pill-ok" : "m6-pill-pend"}
                  onClick={() =>
                    handleUpdateApprovals(
                      { passingOk: !active.approvals.passingOk },
                      "Passing approval toggled."
                    )
                  }
                >
                  {active.approvals.passingOk ? "Approved" : "Pending"}
                </button>
                <input
                  value={active.approvals.passingName}
                  placeholder="Type Name"
                  style={{ height: 22, border: "1px solid #cbd5e1", borderRadius: 5, padding: "0 5px", fontSize: 11 }}
                  onChange={(e) => patchActive({ approvals: { ...active.approvals, passingName: e.target.value } })}
                />
              </div>

              <div className="m6-app-row mand">
                <span>Accounts Ok for Passing (Mandatory)</span>
                <button
                  type="button"
                  className={active.approvals.accountsOk ? "m6-pill-ok" : "m6-pill-pend"}
                  onClick={() => {
                    if (role !== "Accounts" && role !== "Admin") {
                      showToast("Locked: Switch Role to Accounts or Admin.");
                      return;
                    }
                    handleUpdateApprovals(
                      { accountsOk: !active.approvals.accountsOk },
                      !active.approvals.accountsOk ? "Accounts OK approved!" : "Accounts OK reverted."
                    );
                  }}
                >
                  {active.approvals.accountsOk ? "Approved" : "Pending"}
                </button>
                <span style={{ color: "#64748b", fontSize: 11 }}>Accounts ID Only</span>
              </div>

              <div className="m6-app-row">
                <span>Press OK for Tax Payment</span>
                <button
                  type="button"
                  className="m6-btn-press-ok"
                  onClick={() => {
                    if (!active.approvals.accountsOk) {
                      showToast("Blocked: Accounts OK is mandatory first.");
                      return;
                    }
                    handleUpdateApprovals({ taxPaid: true }, "Tax Payment authorized.");
                  }}
                >
                  {active.approvals.taxPaid ? "Paid ✓" : "Press OK"}
                </button>
                <input
                  value={active.approvals.taxPressName}
                  placeholder="Officer Name"
                  style={{ height: 22, border: "1px solid #cbd5e1", borderRadius: 5, padding: "0 5px", fontSize: 11 }}
                  onChange={(e) => patchActive({ approvals: { ...active.approvals, taxPressName: e.target.value } })}
                />
              </div>

              <div className="m6-app-row">
                <span>Tax Status / HSRP</span>
                <span className={active.approvals.taxPaid ? "m6-pill-ok" : "m6-pill-pend"}>
                  {active.approvals.taxPaid ? "Tax Paid" : "Unpaid"}
                </span>
                <button
                  type="button"
                  className={active.approvals.hsrpOrdered ? "m6-pill-ok" : "m6-pill-pend"}
                  onClick={() => {
                    if (!active.approvals.accountsOk) {
                      showToast("Blocked: Accounts OK required before HSRP.");
                      return;
                    }
                    handleUpdateApprovals(
                      { hsrpOrdered: !active.approvals.hsrpOrdered },
                      "HSRP status updated."
                    );
                  }}
                >
                  {active.approvals.hsrpOrdered ? "HSRP Ordered" : "HSRP Pending"}
                </button>
              </div>
            </div>
          </section>
          </div>
          </div>
        </div>

        {/* COLUMN 3: FULL-HEIGHT UNIFIED DOCUMENT VAULT */}
        <DocumentVault
          customer={active}
          role={role}
          onUpdateDoc={handleUpdateDoc}
          onViewDoc={(doc) =>
            setViewerTarget({
              title: doc.name,
              filename: doc.filename,
              uploaded: doc.uploaded,
              sizeKB: doc.sizeKB,
              lowQuality: doc.lowQuality,
              subtitle: doc.ocrMismatch || doc.aiNote || doc.catLabel,
              dataUrl: doc.dataUrl,
              docKey: doc.key,
            })
          }
          onDownloadDoc={(doc) => {
            if (doc.dataUrl) {
              const a = document.createElement("a");
              a.href = doc.dataUrl;
              a.download = doc.filename;
              a.click();
              showToast(`Downloaded ${doc.filename}`);
            } else {
              showToast(`Ready: ${doc.filename}`);
            }
          }}
          onOpenQr={() => setQrOpen(true)}
          onManagerOverride={() =>
            handleUpdateApprovals(
              {
                managerWarningOverrideBy: role,
                managerWarningOverrideAt: new Date().toISOString(),
              },
              "Manager Approval recorded for mandatory document warning."
            )
          }
          onToast={showToast}
        />
      </main>

      <PhoneQrModal open={qrOpen} booking={active} onClose={() => setQrOpen(false)} onToast={showToast} />

      <DocViewerModal
        target={viewerTarget}
        customer={active}
        navIndex={(() => {
          if (!viewerTarget?.docKey) return undefined;
          const up = active.docs.filter((d) => d.uploaded);
          const idx = up.findIndex((d) => d.key === viewerTarget.docKey);
          return idx >= 0 ? idx : undefined;
        })()}
        navTotal={active.docs.filter((d) => d.uploaded).length}
        onNavigate={(dir) => {
          const up = active.docs.filter((d) => d.uploaded);
          if (up.length <= 1 || !viewerTarget?.docKey) return;
          const cur = up.findIndex((d) => d.key === viewerTarget.docKey);
          const nextIdx = (cur + dir + up.length) % up.length;
          const doc = up[nextIdx];
          if (!doc) return;
          setViewerTarget({
            title: doc.name,
            filename: doc.filename,
            uploaded: doc.uploaded,
            sizeKB: doc.sizeKB,
            lowQuality: doc.lowQuality,
            subtitle: doc.ocrMismatch || doc.aiNote || doc.catLabel,
            dataUrl: doc.dataUrl,
            docKey: doc.key,
          });
        }}
        onClose={() => setViewerTarget(null)}
        onFlagLowQuality={(docKey) => {
          handleUpdateDoc(docKey, { lowQuality: true });
          showToast("Document flagged for re-upload.");
        }}
        onReupload={() => {
          setViewerTarget(null);
          setQrOpen(true);
        }}
        onDownload={(fname, dataUrl) => {
          if (dataUrl) {
            const a = document.createElement("a");
            a.href = dataUrl;
            a.download = fname;
            a.click();
          }
          showToast(`Downloading ${fname}`);
        }}
      />
      <DrillDownModal
        type={modalType}
        customer={active}
        onClose={() => setModalType(null)}
        onSave={(updated, msg) => {
          patchActive(updated);
          setModalType(null);
          showToast(msg);
        }}
        onReceiptAction={(idx, action) => {
          if (action === "delete") handleDeleteReceipt(idx);
          else showToast(`Receipt ${action} triggered`);
        }}
        onToast={showToast}
      />

      {toastMsg && (
        <div
          style={{
            position: "fixed",
            bottom: 16,
            right: 16,
            background: "#0f172a",
            color: "#fff",
            padding: "10px 14px",
            borderRadius: 10,
            fontSize: 12.5,
            fontWeight: 600,
            boxShadow: "0 12px 28px rgba(15,23,42,0.28)",
            zIndex: 95,
          }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
