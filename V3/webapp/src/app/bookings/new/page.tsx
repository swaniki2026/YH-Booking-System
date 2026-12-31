"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import { buildAccessoriesForBooking, buildDocs, generateBookingNo, isCashBooking, todayDDMMYYYY } from "@/lib/model-master";
import { calcTentativeDeliveryDate } from "@/lib/ui-helpers";
import { checkBookingDuplicates } from "@/lib/duplicate-check";
import type { BookingRecord, BookingType, RtoPassingType } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";
import { uiAlert } from "@/components/ConfirmDialog";

const fmtINR = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

const secStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid var(--yh-border)",
  borderLeft: "3px solid var(--yh-brand)",
  borderRadius: 14,
  padding: "14px 16px",
};

const lblStyle: React.CSSProperties = {
  fontSize: "calc(10px * var(--yh-scale))",
  fontWeight: 600,
  color: "var(--yh-muted)",
  textTransform: "uppercase",
  letterSpacing: "0.04em",
};

const inpStyle: React.CSSProperties = {
  height: 34,
  width: "100%",
  border: "1px solid var(--yh-border)",
  borderRadius: 8,
  padding: "0 10px",
  fontFamily: "var(--yh-font)",
  fontSize: "calc(12.5px * var(--yh-scale))",
  color: "var(--yh-ink)",
  background: "#fff",
  outline: "none",
};

export default function NewBookingPage() {
  const { bookings: customers, models, branches, financiers, addBooking } = useV2Store();
  const router = useRouter();
  const [summaryOpen, setSummaryOpen] = useState(false);
  const modelList = Object.values(models).filter((m) => m.active);
  const branchList = Object.values(branches).filter((b) => b.active);
  const financierList = Object.values(financiers).filter((f) => f.active);
  const firstModel = modelList[0];

  const [selectedCode, setSelectedCode] = useState("");
  const [modelSearch, setModelSearch] = useState("");
  const [bookingType, setBookingType] = useState<BookingType>("Normal");
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const modelWrapRef = useRef<HTMLDivElement>(null);
  const modelListRef = useRef<HTMLDivElement>(null);
  const colorSelectRef = useRef<HTMLSelectElement>(null);

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    const curLabel = models[selectedCode]
      ? `${models[selectedCode].name} (${models[selectedCode].code})`.toLowerCase()
      : "";
    if (!q || q === curLabel) return modelList;
    return modelList.filter((m) =>
      `${m.name} ${m.code} ${m.group} ${m.segment} ${m.cc}`.toLowerCase().includes(q)
    );
  }, [modelList, modelSearch, models, selectedCode]);

  function selectModelByCode(code: string) {
    const next = models[code];
    if (!next) return;
    setSelectedCode(code);
    setModelSearch(`${next.name} (${next.code})`);
    setModelMenuOpen(false);
    setActiveIdx(0);
    setWaitConfirmed(false);
    setWaitErr("");
    if (next.colors[0]) setColor(next.colors[0]);
  }

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (modelWrapRef.current && !modelWrapRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (!modelMenuOpen || !modelListRef.current) return;
    const item = modelListRef.current.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`);
    item?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, modelMenuOpen]);

  const [rtoType, setRtoType] = useState<RtoPassingType>("Individual");
  const [branch, setBranch] = useState(branchList[0]?.name || "Wakad Main");
  const [salesExec, setSalesExec] = useState("");
  const [bookingDate, setBookingDate] = useState(() => todayDDMMYYYY());

  useEffect(() => {
    try {
      const u = window.localStorage.getItem("yh_v2_logged_in_user_v1");
      if (u) setSalesExec(u);
    } catch {
      // ignore
    }
  }, []);

  const [name, setName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pan, setPan] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [nominee, setNominee] = useState("");
  const [nomineeRelationship, setNomineeRelationship] = useState("");
  const [color, setColor] = useState("");
  const [chassisNo, setChassisNo] = useState("");
  const [engineNo, setEngineNo] = useState("");
  const [financier, setFinancier] = useState("");
  const [bookingAmt, setBookingAmt] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [selfInsurance, setSelfInsurance] = useState(false);
  const [waitConfirmed, setWaitConfirmed] = useState(false);
  const [waitErr, setWaitErr] = useState("");
  const [secondVehicleConfirmed, setSecondVehicleConfirmed] = useState(false);
  const [corpOverride, setCorpOverride] = useState(false);
  const [dupErr, setDupErr] = useState("");

  const dupCheck = useMemo(
    () => checkBookingDuplicates({ phone, chassisNo, engineNo, bookingType }, customers),
    [phone, chassisNo, engineNo, bookingType, customers]
  );

  const selectedModel = selectedCode ? models[selectedCode] : undefined;
  const mm = selectedModel ?? firstModel;
  const isBigWingModel = Boolean(selectedModel && selectedModel.segment.toLowerCase().includes("bigwing"));
  const waitDays = isBigWingModel ? Math.max(0, Math.floor(Number(selectedModel?.waitingPeriodDays) || 0)) : 0;
  const tentativeDeliveryDate = waitDays > 0 ? calcTentativeDeliveryDate(bookingDate || todayDDMMYYYY(), waitDays) : "";
  const isCsd = bookingType === "CSD";
  const exVal = selectedModel
    ? isCsd && selectedModel.csdExShowroom && selectedModel.csdExShowroom > 0
      ? selectedModel.csdExShowroom
      : selectedModel.exShowroom
    : 0;
  const rtoVal = selectedModel
    ? rtoType === "Company"
      ? selectedModel.rtoComp
      : rtoType === "BH"
        ? selectedModel.rtoBh
        : selectedModel.rtoInd
    : 0;
  const insVal = selectedModel ? (selfInsurance ? 0 : selectedModel.insurance) : 0;
  const isCash = isCashBooking(financier);
  const hpVal = !selectedModel || isCash ? 0 : selectedModel.hypo;
  const pricing = [
    { key: "ex", label: "Ex-Showroom", val: exVal },
    { key: "rto", label: "RTO", val: rtoVal },
    { key: "ins", label: "Insurance", val: insVal },
    { key: "hp", label: "HP if Finance", val: hpVal },
    { key: "std", label: "Std Acc", val: selectedModel ? selectedModel.std : 0 },
    { key: "opt", label: "Optional Acc", val: selectedModel ? selectedModel.opt : 0 },
    { key: "gear", label: "Riding Gear", val: selectedModel ? selectedModel.helmets : 0 },
    { key: "ew", label: "EW", val: selectedModel ? selectedModel.ew : 0 },
    { key: "rsa", label: "RSA", val: selectedModel ? selectedModel.rsa : 0 },
    { key: "srv", label: "Srv Charges", val: selectedModel ? 1000 : 0 },
    { key: "disc", label: "Discount (Overall)", val: Math.max(0, Number(discount) || 0) },
  ];
  const totalOnRoad = pricing.reduce((s, p) => (p.key === "disc" ? s - p.val : s + p.val), 0);
  const estBalance = Math.max(0, totalOnRoad - (Number(bookingAmt) || 0));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedModel) {
      void uiAlert("Please search and select a bike model first.", "Select a Model");
      return;
    }
    if (waitDays > 0 && !waitConfirmed) {
      setWaitErr(`Mandatory: Please confirm you informed the customer about the ${waitDays}-day waiting period.`);
      return;
    }
    setWaitErr("");
    if (dupCheck.chassisConflict) {
      setDupErr(`Blocked: Chassis No. is already used on booking ${dupCheck.chassisConflict.bookingNo} (${dupCheck.chassisConflict.name}).`);
      return;
    }
    if (dupCheck.engineConflict) {
      setDupErr(`Blocked: Engine No. is already used on booking ${dupCheck.engineConflict.bookingNo} (${dupCheck.engineConflict.name}).`);
      return;
    }
    if (dupCheck.requiresSecondVehicleConfirm && !secondVehicleConfirmed) {
      setDupErr("Please tick the checkbox confirming this is the customer's 2nd vehicle.");
      return;
    }
    if (dupCheck.exceedsTwoVehicleLimit && !(dupCheck.canCorporateOverride && corpOverride)) {
      setDupErr(
        dupCheck.canCorporateOverride
          ? "This mobile number already has 2+ active bookings. Tick Corporate Override (Manager/Admin) to proceed."
          : "Blocked: This mobile number already has 2 active bookings. Maximum 2 vehicles allowed per customer (except Corporate)."
      );
      return;
    }
    setDupErr("");
    if (!name.trim() || !phone.trim()) return;
    const today = bookingDate || todayDDMMYYYY();
    const ch = (chassisNo || "").trim().toUpperCase();
    const record: BookingRecord = {
      id: Date.now(),
      bookingNo: generateBookingNo(Math.floor(1 + Math.random() * 900), today, lastName || name),
      bookingDate: today,
      waitingPeriod: waitDays > 0 ? `${waitDays} days` : undefined,
      waitingPeriodDays: waitDays > 0 ? waitDays : undefined,
      tentativeDeliveryDate: waitDays > 0 ? tentativeDeliveryDate : undefined,
      waitingPeriodConfirmed: waitDays > 0 ? waitConfirmed : undefined,
      waitingPeriodConfirmedAt: waitDays > 0 && waitConfirmed ? new Date().toISOString() : undefined,
      bookingType,
      branch,
      businessLine: mm.segment,
      salesExec,
      ageingDays: 0,
      name: name.trim().toUpperCase(),
      middleName: middleName.trim().toUpperCase(),
      lastName: lastName.trim().toUpperCase(),
      email: email.trim(),
      pan: pan.trim().toUpperCase(),
      city: city.trim(),
      address: address.trim().toUpperCase(),
      pinCode: pinCode.trim(),
      age: 0,
      phone: phone.trim(),
      nominee: nominee.trim(),
      nomineeRelationship: nomineeRelationship || undefined,
      mode: isCash ? "CASH" : `CASH / FIN - ${financier}`,
      financier: isCash ? "CASH" : financier,
      loanAmount: isCash ? 0 : Math.max(0, totalOnRoad - mm.downpayment),
      downPayment: isCash ? totalOnRoad : mm.downpayment,
      hypothecation: isCash ? "No" : `Yes (${financier})`,
      selfInsurance,
      model: mm.code,
      variant: mm.cc,
      color: color.toUpperCase(),
      chassisNo: ch,
      engineNo: engineNo.trim().toUpperCase(),
      keyNo: `K-${ch}`,
      rtoCode: bookingType === "CSD" || bookingType === "BH" || rtoType === "BH" ? "BH" : "MH-61",
      rtoType: bookingType === "CSD" || bookingType === "BH" ? "BH" : bookingType === "Corporate" ? "Company" : rtoType,
      passingType: bookingType === "CSD" || bookingType === "BH" || rtoType === "BH" ? "BH" : "MH-61",
      stageHistory: `Created ${today} (${mm.code} · ${bookingType} · ${rtoType} RTO)`,
      auditLog: [
        ...(dupCheck.requiresSecondVehicleConfirm && secondVehicleConfirmed
          ? [
              {
                id: `aud-${Date.now()}-2v`,
                at: new Date().toISOString(),
                user: salesExec || "Staff",
                source: "BS Desk" as const,
                action: "2nd Vehicle Confirmed",
                detail: `Customer already has active booking ${dupCheck.phoneMatches[0]?.bookingNo || ""}`,
              },
            ]
          : []),
        ...(dupCheck.canCorporateOverride && corpOverride
          ? [
              {
                id: `aud-${Date.now()}-co`,
                at: new Date().toISOString(),
                user: salesExec || "Manager",
                source: "BS Desk" as const,
                action: "Corporate Override",
                detail: `Approved 3rd+ vehicle for mobile ${phone.trim()} (${dupCheck.phoneMatches.length} existing)`,
              },
            ]
          : []),
      ],
      pricing,
      accessories: buildAccessoriesForBooking(mm.code, mm.segment),
      receipts: bookingAmt > 0 ? [{ receiptNo: "R1", label: "R1", date: today, mode: "Online", amount: bookingAmt, uploaded: false }] : [],
      docs: buildDocs(ch, [], bookingType),
      approvals: {
        passingOk: false,
        passingName: "",
        accountsOk: false,
        taxPressName: "",
        taxPaid: false,
        hsrpOrdered: false,
        hsrpOrderDate: "",
        hsrpRecdDate: "",
      },
    };
    addBooking(record, { corporateOverride: dupCheck.canCorporateOverride && corpOverride });
    try {
      window.sessionStorage.setItem("yh_cockpit_open_booking", record.bookingNo);
    } catch {
      // ignore
    }
    router.push(`/?booking=${encodeURIComponent(record.bookingNo)}`);
  }

  return (
    <V2PageShell title="New Booking">
      <form
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.requestSubmit();
          }
        }}
        autoComplete="off"
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        {/* Top Booking Type Pill Strip */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(["Normal", "CSD", "Corporate", "BH"] as BookingType[]).map((bt) => {
              const active = bookingType === bt;
              return (
                <button
                  key={bt}
                  type="button"
                  onClick={() => setBookingType(bt)}
                  style={{
                    height: 30,
                    padding: "0 13px",
                    borderRadius: 99,
                    border: `1px solid ${active ? "var(--yh-brand)" : "var(--yh-border)"}`,
                    background: active ? "var(--yh-brand)" : "#fff",
                    color: active ? "#fff" : "var(--yh-ink-2)",
                    fontFamily: "var(--yh-font)",
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  {bt === "Normal" ? "Normal Booking" : bt === "CSD" ? "CSD Booking" : bt === "BH" ? "BH Series" : "Corporate"}
                </button>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 12, background: "#fff", border: "1px solid var(--yh-border)", borderRadius: 99, padding: "4px 10px" }}>
              Date: <strong>{bookingDate}</strong>
            </span>
          </div>
        </div>

        {/* 2-Column Layout on Desktop; Full-Width + Slim Bottom Bar on Tablet (<=1024px) */}
        <div className="yh-nb-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* 1. Vehicle & Model */}
            <section style={secStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <strong style={{ fontSize: "calc(13.5px * var(--yh-scale))" }}>1. Vehicle &amp; Model</strong>
                <span style={{ fontSize: 11, color: "var(--yh-muted)" }}>↑↓ navigate · Enter / Tab select · Esc close</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px 10px" }}>
                <div ref={modelWrapRef} style={{ gridColumn: "1 / 3", position: "relative", display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Search Model *</label>
                  <input
                    type="text"
                    role="combobox"
                    autoFocus
                    aria-expanded={modelMenuOpen}
                    aria-autocomplete="list"
                    aria-activedescendant={modelMenuOpen && filteredModels[activeIdx] ? `model-opt-${activeIdx}` : undefined}
                    autoComplete="off"
                    style={inpStyle}
                    placeholder="Type model name or code (e.g. Activa, CB 350, Shine)…"
                    value={modelSearch}
                    onFocus={() => {
                      setModelMenuOpen(true);
                      setActiveIdx(0);
                    }}
                    onBlur={() => {
                      setTimeout(() => setModelMenuOpen(false), 120);
                    }}
                    onChange={(e) => {
                      setModelSearch(e.target.value);
                      setModelMenuOpen(true);
                      setActiveIdx(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        if (!modelMenuOpen) {
                          setModelMenuOpen(true);
                          setActiveIdx(0);
                        } else {
                          setActiveIdx((i) => Math.min(Math.max(0, filteredModels.length - 1), i + 1));
                        }
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        if (!modelMenuOpen) {
                          setModelMenuOpen(true);
                          setActiveIdx(Math.max(0, filteredModels.length - 1));
                        } else {
                          setActiveIdx((i) => Math.max(0, i - 1));
                        }
                      } else if (e.key === "Home" && modelMenuOpen) {
                        e.preventDefault();
                        setActiveIdx(0);
                      } else if (e.key === "End" && modelMenuOpen) {
                        e.preventDefault();
                        setActiveIdx(Math.max(0, filteredModels.length - 1));
                      } else if (e.key === "Enter" && modelMenuOpen) {
                        e.preventDefault();
                        const pick = filteredModels[activeIdx];
                        if (pick) {
                          selectModelByCode(pick.code);
                          setTimeout(() => colorSelectRef.current?.focus(), 0);
                        }
                      } else if (e.key === "Tab" && !e.shiftKey && modelMenuOpen) {
                        const pick = filteredModels[activeIdx];
                        if (pick && (!selectedCode || modelSearch.trim().toLowerCase() !== `${models[selectedCode]?.name} (${models[selectedCode]?.code})`.toLowerCase())) {
                          selectModelByCode(pick.code);
                        } else {
                          setModelMenuOpen(false);
                        }
                      } else if (e.key === "Escape") {
                        setModelMenuOpen(false);
                      }
                    }}
                  />
                  {modelMenuOpen && (
                    <div
                      ref={modelListRef}
                      role="listbox"
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        right: 0,
                        marginTop: 4,
                        maxHeight: 260,
                        overflowY: "auto",
                        background: "#fff",
                        border: "1px solid var(--yh-border)",
                        borderRadius: 10,
                        boxShadow: "0 12px 28px rgba(15,23,42,0.14)",
                        zIndex: 80,
                      }}
                    >
                      {filteredModels.length === 0 ? (
                        <div style={{ padding: "10px 12px", fontSize: 12.5, color: "var(--yh-muted)" }}>No matching models found.</div>
                      ) : (
                        filteredModels.map((m, idx) => {
                          const isActive = idx === activeIdx;
                          return (
                            <button
                              key={m.code}
                              id={`model-opt-${idx}`}
                              role="option"
                              aria-selected={isActive}
                              type="button"
                              data-idx={idx}
                              onMouseEnter={() => setActiveIdx(idx)}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectModelByCode(m.code);
                                setTimeout(() => colorSelectRef.current?.focus(), 0);
                              }}
                              style={{
                                width: "100%",
                                textAlign: "left",
                                padding: "8px 12px",
                                border: "none",
                                borderLeft: isActive ? "3px solid var(--yh-brand)" : "3px solid transparent",
                                borderBottom: "1px solid #f1f5f9",
                                background: isActive ? "#fde8ec" : "#fff",
                                cursor: "pointer",
                                display: "flex",
                                justifyContent: "space-between",
                                fontFamily: "var(--yh-font)",
                                fontSize: 12.5,
                              }}
                            >
                              <span>
                                <strong>{m.name}</strong> <span style={{ color: "var(--yh-muted)" }}>· {m.code}</span>
                              </span>
                              <span style={{ fontWeight: 600 }}>{fmtINR(m.exShowroom)}</span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Colour *</label>
                  <select ref={colorSelectRef} style={inpStyle} value={color} onChange={(e) => setColor(e.target.value)}>
                    <option value="">Select colour…</option>
                    {(selectedModel?.colors || []).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Branch *</label>
                  <select style={inpStyle} value={branch} onChange={(e) => setBranch(e.target.value)}>
                    {branchList.map((br) => (
                      <option key={br.code} value={br.name}>
                        {br.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>RTO Passing Type</label>
                  <select style={inpStyle} value={rtoType} onChange={(e) => setRtoType(e.target.value as RtoPassingType)}>
                    <option value="Individual">Individual (MH-61)</option>
                    <option value="Company">Company</option>
                    <option value="BH">BH Series</option>
                  </select>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Booking Date</label>
                  <input style={inpStyle} value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Engine No.</label>
                  <input style={inpStyle} value={engineNo} onChange={(e) => { setEngineNo(e.target.value); setDupErr(""); }} placeholder="Optional" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Chassis No.</label>
                  <input style={inpStyle} value={chassisNo} onChange={(e) => { setChassisNo(e.target.value); setDupErr(""); }} placeholder="Optional" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Sales Executive</label>
                  <input style={inpStyle} value={salesExec} onChange={(e) => setSalesExec(e.target.value)} />
                </div>

                {(dupCheck.chassisConflict || dupCheck.engineConflict) && (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      background: "#fef2f2",
                      border: "1.5px solid #dc2626",
                      borderRadius: 10,
                      padding: "8px 12px",
                      fontSize: 12,
                      fontWeight: 600,
                      color: "#991b1b",
                    }}
                  >
                    {dupCheck.chassisConflict && (
                      <div>
                        🚫 Duplicate Chassis No.: Already allotted to <strong>{dupCheck.chassisConflict.bookingNo}</strong> ({dupCheck.chassisConflict.name}).
                      </div>
                    )}
                    {dupCheck.engineConflict && (
                      <div>
                        🚫 Duplicate Engine No.: Already allotted to <strong>{dupCheck.engineConflict.bookingNo}</strong> ({dupCheck.engineConflict.name}).
                      </div>
                    )}
                  </div>
                )}

                {waitDays > 0 && (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      background: waitConfirmed ? "#f0fdf4" : "#fffbeb",
                      border: `1.5px solid ${waitErr ? "#dc2626" : waitConfirmed ? "#86efac" : "#fcd34d"}`,
                      borderRadius: 10,
                      padding: "10px 12px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 7,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>
                        Tentative Delivery Date:{" "}
                        <span style={{ color: "#c80025" }}>{tentativeDeliveryDate}</span>
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, background: "#0f172a", color: "#fff", padding: "2px 8px", borderRadius: 99 }}>
                        BigWing · {waitDays} days waiting
                      </span>
                    </div>
                    <label
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                        fontSize: 12.5,
                        color: "#1e293b",
                        fontWeight: 600,
                        cursor: "pointer",
                        lineHeight: 1.4,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={waitConfirmed}
                        onChange={(e) => {
                          setWaitConfirmed(e.target.checked);
                          if (e.target.checked) setWaitErr("");
                        }}
                        style={{ width: 16, height: 16, marginTop: 1, accentColor: "#16a34a", flexShrink: 0 }}
                      />
                      <span>
                        I have informed the customer that currently we are running at{" "}
                        <strong>{waitDays} days</strong> of waiting period for this model from the Date of Booking. *
                      </span>
                    </label>
                    {waitErr && (
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: "#b91c1c" }}>{waitErr}</div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* 2. Customer Details */}
            <section style={secStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <strong style={{ fontSize: "calc(13.5px * var(--yh-scale))" }}>2. Customer Details</strong>
                <span style={{ fontSize: 11, color: "var(--yh-muted)" }}>Used for Form 20, Invoice &amp; WhatsApp KYC</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px 10px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>First Name *</label>
                  <input style={inpStyle} required value={name} onChange={(e) => setName(e.target.value)} placeholder="First name" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Middle Name</label>
                  <input style={inpStyle} value={middleName} onChange={(e) => setMiddleName(e.target.value)} placeholder="Optional" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Last Name *</label>
                  <input style={inpStyle} required value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Mobile No. *</label>
                  <input
                    style={inpStyle}
                    required
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setSecondVehicleConfirmed(false);
                      setCorpOverride(false);
                      setDupErr("");
                    }}
                    placeholder="10-digit WhatsApp no."
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>PAN No.</label>
                  <input style={inpStyle} value={pan} onChange={(e) => setPan(e.target.value)} placeholder="ABCDE1234F" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>PIN Code</label>
                  <input style={inpStyle} value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
                </div>
                <div style={{ gridColumn: "1 / 3", display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Full Address</label>
                  <input style={inpStyle} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Flat / House, Society, Road, Area" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>City</label>
                  <input style={inpStyle} value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Email</label>
                  <input style={inpStyle} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Optional" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Nominee</label>
                  <input style={inpStyle} value={nominee} onChange={(e) => setNominee(e.target.value)} placeholder="Nominee full name" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Relationship</label>
                  <select style={inpStyle} value={nomineeRelationship} onChange={(e) => setNomineeRelationship(e.target.value)}>
                    <option value="">Select relationship…</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Son">Son</option>
                    <option value="Daughter">Daughter</option>
                    <option value="Brother">Brother</option>
                    <option value="Sister">Sister</option>
                    <option value="Legal Guardian">Legal Guardian</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                {dupCheck.requiresSecondVehicleConfirm && (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      background: secondVehicleConfirmed ? "#f0fdf4" : "#fffbeb",
                      border: `1.5px solid ${secondVehicleConfirmed ? "#86efac" : "#f59e0b"}`,
                      borderRadius: 10,
                      padding: "9px 12px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#92400e" }}>
                      ⚠️ Existing customer: 1 active booking found — <strong>{dupCheck.phoneMatches[0].bookingNo}</strong> ({dupCheck.phoneMatches[0].model} · {dupCheck.phoneMatches[0].bookingDate})
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, fontWeight: 600, color: "#1e293b", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={secondVehicleConfirmed}
                        onChange={(e) => {
                          setSecondVehicleConfirmed(e.target.checked);
                          if (e.target.checked) setDupErr("");
                        }}
                        style={{ width: 16, height: 16, accentColor: "#16a34a" }}
                      />
                      <span>I confirm this is the customer&apos;s 2nd vehicle booking. *</span>
                    </label>
                  </div>
                )}

                {dupCheck.exceedsTwoVehicleLimit && (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      background: "#fef2f2",
                      border: "1.5px solid #dc2626",
                      borderRadius: 10,
                      padding: "9px 12px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#991b1b" }}>
                      🚫 Limit reached: This mobile number already has <strong>{dupCheck.phoneMatches.length}</strong> active bookings (
                      {dupCheck.phoneMatches.map((m) => m.bookingNo).join(", ")}). Maximum 2 vehicles allowed per customer.
                    </div>
                    {dupCheck.canCorporateOverride ? (
                      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, fontWeight: 600, color: "#7f1d1d", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={corpOverride}
                          onChange={(e) => {
                            setCorpOverride(e.target.checked);
                            if (e.target.checked) setDupErr("");
                          }}
                          style={{ width: 16, height: 16, accentColor: "#dc2626" }}
                        />
                        <span>Manager / Admin Corporate Override: Allow 3rd+ vehicle for this Corporate booking.</span>
                      </label>
                    ) : (
                      <div style={{ fontSize: 11.5, color: "#7f1d1d" }}>
                        Switch Booking Type to <strong>Corporate</strong> for Manager/Admin override if this is a fleet order.
                      </div>
                    )}
                  </div>
                )}

                {dupErr && (
                  <div style={{ gridColumn: "1 / -1", fontSize: 12, fontWeight: 700, color: "#b91c1c" }}>{dupErr}</div>
                )}
              </div>
            </section>

            {/* 3. Payment & Adjustments */}
            <section style={secStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <strong style={{ fontSize: "calc(13.5px * var(--yh-scale))" }}>3. Payment &amp; Adjustments</strong>
                <span style={{ fontSize: 11, color: "var(--yh-muted)" }}>Booking Amount starts at 0</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px 10px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Financier</label>
                  <select style={inpStyle} value={financier} onChange={(e) => setFinancier(e.target.value)}>
                    <option value="">— Cash / Self Finance —</option>
                    {financierList.map((f) => (
                      <option key={f.code} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Booking Amt (₹)</label>
                  <input type="number" className="tabular" style={inpStyle} value={bookingAmt} onChange={(e) => setBookingAmt(Number(e.target.value) || 0)} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={lblStyle}>Discount (Overall ₹)</label>
                  <input type="number" min={0} className="tabular" style={inpStyle} value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} />
                </div>
                <label
                  style={{
                    gridColumn: "1 / -1",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: selfInsurance ? "#166534" : "var(--yh-ink-2)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selfInsurance}
                    onChange={(e) => setSelfInsurance(e.target.checked)}
                    style={{ width: 15, height: 15, accentColor: "#16a34a" }}
                  />
                  <span>Customer opted for Self Insurance (sets Insurance to ₹0)</span>
                </label>
              </div>
            </section>
          </div>

          {/* Tablet Backdrop for Summary Drawer */}
          <div
            className={`yh-nb-backdrop${summaryOpen ? " open" : ""}`}
            onClick={() => setSummaryOpen(false)}
          />

          {/* Sticky On-Road Summary (Desktop right col / Tablet slide-up sheet) */}
          <aside className={`yh-nb-summary-aside${summaryOpen ? " open" : ""}`}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <strong style={{ fontSize: "calc(14px * var(--yh-scale))" }}>On-Road Summary</strong>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: "3px 8px",
                  borderRadius: 99,
                  background: selectedModel ? "#dcfce7" : "#f1f5f9",
                  color: selectedModel ? "#166534" : "var(--yh-muted)",
                }}
              >
                {selectedModel ? selectedModel.code : "No model"}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
              <div style={{ background: "var(--yh-canvas)", border: "1px solid var(--yh-border)", borderRadius: 10, padding: "8px 10px" }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: "var(--yh-muted)", textTransform: "uppercase" }}>Booking Paid</div>
                <div className="tabular" style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 700, color: "var(--yh-ok)" }}>{fmtINR(bookingAmt)}</div>
              </div>
              <div style={{ background: "var(--yh-brand-tint)", border: "1px solid var(--yh-brand-border)", borderRadius: 10, padding: "8px 10px" }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: "var(--yh-brand)", textTransform: "uppercase" }}>Est. Balance</div>
                <div className="tabular" style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 700, color: "var(--yh-brand)" }}>{fmtINR(estBalance)}</div>
              </div>
            </div>

            {pricing.map((p) => {
              const isDisc = p.key === "disc";
              return (
                <div
                  key={p.key}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "5px 0",
                    fontSize: "calc(12px * var(--yh-scale))",
                    borderBottom: "1px solid var(--yh-border-subtle)",
                    color: isDisc ? "var(--yh-brand)" : "var(--yh-ink-2)",
                  }}
                >
                  <span>{p.label}</span>
                  <strong className="tabular">{isDisc ? `−${fmtINR(p.val)}` : fmtINR(p.val)}</strong>
                </div>
              );
            })}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                borderTop: "1.5px solid var(--yh-ink)",
                marginTop: 6,
                paddingTop: 9,
                fontSize: "calc(14.5px * var(--yh-scale))",
                fontWeight: 700,
              }}
            >
              <span>Total On-Road</span>
              <span className="tabular">{fmtINR(totalOnRoad)}</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
              <button
                type="submit"
                style={{
                  height: 38,
                  borderRadius: 9,
                  border: "none",
                  background: "var(--yh-brand)",
                  color: "#fff",
                  fontFamily: "var(--yh-font)",
                  fontSize: "calc(13px * var(--yh-scale))",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Create Booking &amp; Open Cockpit →
              </button>
              <Link
                href="/home"
                style={{
                  height: 34,
                  borderRadius: 9,
                  border: "1px solid var(--yh-border)",
                  background: "#fff",
                  color: "var(--yh-ink-2)",
                  fontSize: "calc(12.5px * var(--yh-scale))",
                  fontWeight: 500,
                  textDecoration: "none",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                Cancel
              </Link>
            </div>
          </aside>
        </div>

        {/* Tablet Slim Sticky Bottom Bar (<=1024px only) */}
        <div className="yh-nb-bottom-bar">
          <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
            <span style={{ fontSize: 10, fontWeight: 600, color: "var(--yh-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              Total On-Road
            </span>
            <strong className="tabular" style={{ fontSize: 16, color: "var(--yh-ink)", lineHeight: 1.2 }}>
              {fmtINR(totalOnRoad)}
            </strong>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setSummaryOpen((v) => !v)}
              style={{
                height: 36,
                padding: "0 12px",
                borderRadius: 9,
                border: "1px solid var(--yh-border)",
                background: "#f8fafc",
                color: "var(--yh-ink)",
                fontFamily: "var(--yh-font)",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {summaryOpen ? "Hide Breakdown ▾" : "Breakdown ▴"}
            </button>
            <button
              type="submit"
              style={{
                height: 36,
                padding: "0 14px",
                borderRadius: 9,
                border: "none",
                background: "var(--yh-brand)",
                color: "#fff",
                fontFamily: "var(--yh-font)",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Create →
            </button>
          </div>
        </div>
      </form>
    </V2PageShell>
  );
}
