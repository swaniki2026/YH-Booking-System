"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  buildAccessoriesForBooking,
  buildDocs,
  generateBookingNo,
  todayDDMMYYYY,
} from "@/lib/model-master";
import { calcTentativeDeliveryDate } from "@/lib/ui-helpers";
import { checkBookingDuplicates, type DuplicateCheckResult } from "@/lib/duplicate-check";
import type {
  AccessoryItem,
  BookingAuditEntry,
  BookingRecord,
  BookingType,
  PassingTick,
  RtoPassingType,
} from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";
import { AccessoryPickerModal } from "./tabs/AccessoryPickerModal";
import { DuplicatePhoneModal } from "./DuplicatePhoneModal";
import { useBackHandler } from "@/lib/useBackButton";

const fmtINR = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const RELATIONSHIPS = ["Spouse", "Father", "Mother", "Son", "Daughter", "Brother", "Sister", "Other"];

interface Props {
  onCancel: () => void;
  onScanNow: (bookingNo: string) => void;
  onSendKyc: (bookingNo: string, customerName: string, phone: string, model: string) => Promise<void>;
}

const cardStyle: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 12,
  padding: "11px 12px",
  display: "grid",
  gap: 8,
};

const lblStyle: React.CSSProperties = {
  fontSize: "calc(10.5px * var(--yh-scale))",
  fontWeight: 600,
  color: "#475569",
  display: "flex",
  alignItems: "center",
  gap: 5,
};

const numBadgeStyle: React.CSSProperties = {
  width: 16,
  height: 16,
  borderRadius: 5,
  background: "#f1f5f9",
  color: "#64748b",
  fontSize: "calc(9.5px * var(--yh-scale))",
  display: "inline-grid",
  placeItems: "center",
  fontWeight: 600,
  flexShrink: 0,
};

const baseInpStyle: React.CSSProperties = {
  height: 36,
  width: "100%",
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  padding: "0 9px",
  fontFamily: "var(--yh-font)",
  fontSize: "calc(12.5px * var(--yh-scale))",
  fontWeight: 500,
  color: "#0f172a",
  background: "#ffffff",
  outline: "none",
};

const missStyle = (missing: boolean): React.CSSProperties =>
  missing
    ? { ...baseInpStyle, borderColor: "#f87171", background: "#fef2f2" }
    : baseInpStyle;

export function MobileNewBooking({ onCancel, onScanNow, onSendKyc }: Props) {
  const {
    bookings: existingBookings,
    models: modelsMap,
    branches: branchesMap,
    financiers: financiersMap,
    accessoryMaster,
    addBooking,
    replaceBookingLocal,
  } = useV2Store();

  const models = useMemo(
    () => Object.values(modelsMap).filter((m) => m.active),
    [modelsMap]
  );
  const branches = useMemo(
    () => Object.values(branchesMap).filter((b) => b.active !== false),
    [branchesMap]
  );
  const financiers = useMemo(
    () => Object.values(financiersMap).filter((f) => f.active),
    [financiersMap]
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 — Tab 1 fields (1 -> 11)
  const [bookingDate, setBookingDate] = useState(todayDDMMYYYY());
  const [salesExec, setSalesExec] = useState("");
  const [passing, setPassing] = useState<PassingTick>("MH-61");
  const [bookingType, setBookingType] = useState<BookingType>("Normal");
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [age, setAge] = useState("");
  const [pan, setPan] = useState("");
  const [nominee, setNominee] = useState("");
  const [nomineeRelationship, setNomineeRelationship] = useState("");

  // Step 2 — Tab 2 fields
  const [branch, setBranch] = useState(branches[0]?.name || "");
  const [modelSearch, setModelSearch] = useState("");
  const [selectedCode, setSelectedCode] = useState("");
  const [color, setColor] = useState("");
  const [chassisNo, setChassisNo] = useState("");
  const [engineNo, setEngineNo] = useState("");
  const [payMode, setPayMode] = useState<"cash" | "finance">("cash");
  const [financier, setFinancier] = useState("");
  const [accessories, setAccessories] = useState<AccessoryItem[]>([]);
  const [accModal, setAccModal] = useState<"std" | "opt" | null>(null);
  const [ridingGearItem, setRidingGearItem] = useState("");
  const [ridingGearAmt, setRidingGearAmt] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [bookingAmt, setBookingAmt] = useState(0);
  const [waitConfirmed, setWaitConfirmed] = useState(false);

  // Save & duplicate state
  const [savedRecord, setSavedRecord] = useState<BookingRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendingKyc, setSendingKyc] = useState(false);
  const [err, setErr] = useState("");
  const creatingRef = useRef(false);
  const confirmedDupPhoneRef = useRef<string | null>(null);
  const [dupModal, setDupModal] = useState<{
    phone: string;
    matches: DuplicateCheckResult["phoneMatches"];
  } | null>(null);
  const [dupAudit, setDupAudit] = useState<BookingAuditEntry[]>([]);

  const DRAFT_KEY = "yh_mobile_new_booking_draft_v1";

  // Restore saved local draft on mount (crash/reload protection on mobile)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Record<string, unknown>;
        if (typeof d.firstName === "string") setFirstName(d.firstName);
        if (typeof d.middleName === "string") setMiddleName(d.middleName);
        if (typeof d.lastName === "string") setLastName(d.lastName);
        if (typeof d.address === "string") setAddress(d.address);
        if (typeof d.phone === "string") setPhone(d.phone);
        if (typeof d.email === "string") setEmail(d.email);
        if (typeof d.pinCode === "string") setPinCode(d.pinCode);
        if (typeof d.age === "string") setAge(d.age);
        if (typeof d.pan === "string") setPan(d.pan);
        if (typeof d.nominee === "string") setNominee(d.nominee);
        if (typeof d.nomineeRelationship === "string") setNomineeRelationship(d.nomineeRelationship);
        if (typeof d.passing === "string") setPassing(d.passing as PassingTick);
        if (typeof d.bookingType === "string") setBookingType(d.bookingType as BookingType);
        if (typeof d.branch === "string" && d.branch) setBranch(d.branch);
        if (typeof d.selectedCode === "string") setSelectedCode(d.selectedCode);
        if (typeof d.color === "string") setColor(d.color);
        if (typeof d.chassisNo === "string") setChassisNo(d.chassisNo);
        if (typeof d.engineNo === "string") setEngineNo(d.engineNo);
        if (d.payMode === "cash" || d.payMode === "finance") setPayMode(d.payMode);
        if (typeof d.financier === "string") setFinancier(d.financier);
      }
      const u = window.localStorage.getItem("yh_v2_logged_in_user_v1") || "";
      if (u) setSalesExec(u);
    } catch {
      // ignore
    }
  }, []);

  // Auto-backup draft to localStorage on every keystroke so a crash/reload never loses data
  useEffect(() => {
    if (step === 3) return;
    try {
      window.localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          firstName,
          middleName,
          lastName,
          address,
          phone,
          email,
          pinCode,
          age,
          pan,
          nominee,
          nomineeRelationship,
          passing,
          bookingType,
          branch,
          selectedCode,
          color,
          chassisNo,
          engineNo,
          payMode,
          financier,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    step, firstName, middleName, lastName, address, phone, email, pinCode, age, pan,
    nominee, nomineeRelationship, passing, bookingType, branch, selectedCode, color,
    chassisNo, engineNo, payMode, financier,
  ]);

  useEffect(() => {
    if (!branch && branches.length > 0) setBranch(branches[0].name);
  }, [branch, branches]);

  const model = useMemo(
    () => models.find((m) => m.code === selectedCode) || undefined,
    [models, selectedCode]
  );

  // Initialize live Accessories Master list when model changes
  useEffect(() => {
    if (!model) {
      if (accessories.length === 0) {
        setAccessories(buildAccessoriesForBooking("", "Red Wing", accessoryMaster));
      }
      return;
    }
    setAccessories(buildAccessoriesForBooking(model.code, model.segment, accessoryMaster));
    if (!color || !model.colors.includes(color)) {
      setColor(model.colors[0] || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model?.code, accessoryMaster]);

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) return models.slice(0, 10);
    return models
      .filter((m) => `${m.name} ${m.code} ${m.group}`.toLowerCase().includes(q))
      .slice(0, 10);
  }, [models, modelSearch]);

  // Duplicate Phone check (triggers popup right on 10th digit)
  const cleanPhone = phone.replace(/\D/g, "").slice(0, 10);
  useEffect(() => {
    if (savedRecord) return;
    if (cleanPhone.length !== 10) {
      if (dupModal) setDupModal(null);
      return;
    }
    if (confirmedDupPhoneRef.current === cleanPhone) return;
    const dup = checkBookingDuplicates({ phone: cleanPhone }, existingBookings);
    if (dup.phoneMatches.length > 0) {
      setDupModal({ phone: cleanPhone, matches: dup.phoneMatches });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanPhone, savedRecord, existingBookings]);

  // Live Engine / Chassis duplicate check
  const vehDup = useMemo(
    () =>
      checkBookingDuplicates(
        {
          bookingNo: savedRecord?.bookingNo,
          chassisNo,
          engineNo,
        },
        existingBookings
      ),
    [savedRecord?.bookingNo, chassisNo, engineNo, existingBookings]
  );

  // Derived pricing (SRV lives strictly inside Standard Accessories!)
  const isCsd = bookingType === "CSD";
  const isBh = bookingType === "BH" || passing === "BH";
  const rtoType: RtoPassingType = isCsd || isBh ? "BH" : bookingType === "Corporate" ? "Company" : "Individual";
  const exVal = isCsd && model?.csdExShowroom ? model.csdExShowroom : model?.exShowroom || 0;
  const rtoVal =
    rtoType === "BH" ? model?.rtoBh || 0 : rtoType === "Company" ? model?.rtoComp || 0 : model?.rtoInd || 0;
  const insVal = model?.insurance || 0;
  const hpVal = payMode === "finance" ? model?.hypo || 500 : 0;
  const stdAccTotal = accessories
    .filter((a) => a.kind === "std" && a.checked && !a.foc)
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const optAccTotal = accessories
    .filter((a) => a.kind === "opt" && a.checked && !a.foc)
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const ewVal = model?.ew || 0;
  const rsaVal = model?.rsa || 0;
  const totalOnRoad = Math.max(
    0,
    exVal + rtoVal + insVal + hpVal + stdAccTotal + optAccTotal + Math.max(0, ridingGearAmt) + ewVal + rsaVal - Math.max(0, discount)
  );

  const isBigWingModel = Boolean(model && model.segment.toLowerCase().includes("bigwing"));
  const waitDays = isBigWingModel ? Math.max(0, Math.floor(Number(model?.waitingPeriodDays) || 0)) : 0;
  const tentativeDeliveryDate = waitDays > 0 ? calcTentativeDeliveryDate(bookingDate || todayDDMMYYYY(), waitDays) : "";

  function buildRecord(bookingNoOverride?: string, idOverride?: number): BookingRecord {
    const today = bookingDate || todayDDMMYYYY();
    const ch = chassisNo.trim().toUpperCase();
    const en = engineNo.trim().toUpperCase();
    const isCash = payMode === "cash";
    const chosenFin = isCash ? "CASH" : financier || "FINANCE";
    const bookingNo =
      bookingNoOverride ||
      savedRecord?.bookingNo ||
      generateBookingNo(existingBookings.length + 1, today, lastName || firstName);

    return {
      id: idOverride || savedRecord?.id || Date.now(),
      bookingNo,
      bookingDate: today,
      waitingPeriod: waitDays > 0 ? `${waitDays} days` : undefined,
      waitingPeriodDays: waitDays > 0 ? waitDays : undefined,
      tentativeDeliveryDate: waitDays > 0 ? tentativeDeliveryDate : undefined,
      waitingPeriodConfirmed: waitDays > 0 ? waitConfirmed : undefined,
      waitingPeriodConfirmedAt: waitDays > 0 && waitConfirmed ? new Date().toISOString() : undefined,
      bookingType,
      branch: branch || branches[0]?.name || "",
      businessLine: model?.segment || "Red Wing",
      salesExec: salesExec.trim(),
      ageingDays: savedRecord?.ageingDays || 0,
      name: firstName.trim().toUpperCase(),
      middleName: middleName.trim().toUpperCase(),
      lastName: lastName.trim().toUpperCase(),
      email: email.trim(),
      pan: pan.trim().toUpperCase(),
      city: "",
      address: address.trim().toUpperCase(),
      pinCode: pinCode.replace(/\D/g, "").slice(0, 6),
      age: Number(age) || 0,
      phone: cleanPhone,
      nominee: nominee.trim().toUpperCase(),
      nomineeRelationship: nomineeRelationship || undefined,
      mode: isCash ? "CASH" : `CASH / FIN - ${chosenFin}`,
      financier: chosenFin,
      loanAmount: isCash ? 0 : Math.max(0, totalOnRoad - (model?.downpayment || 0)),
      downPayment: isCash ? totalOnRoad : model?.downpayment || 0,
      hypothecation: isCash ? "No" : `Yes (${chosenFin})`,
      model: model?.code || "",
      variant: model?.cc || "",
      color: (color || model?.colors?.[0] || "").toUpperCase(),
      chassisNo: ch,
      engineNo: en,
      keyNo: ch ? `K-${ch}` : "",
      rtoCode: isCsd || isBh ? "BH" : passing,
      rtoType,
      passingType: isCsd || isBh ? "BH" : passing,
      ridingGearName: ridingGearItem.trim() || undefined,
      stageHistory: savedRecord?.stageHistory || `Created on Mobile Assist ${today} (Step 1 auto-saved)`,
      auditLog: [...(savedRecord?.auditLog || []), ...dupAudit],
      pricing: [
        { key: "ex", label: "Ex-Showroom", val: exVal },
        { key: "rto", label: "RTO", val: rtoVal },
        { key: "ins", label: "Insurance", val: insVal },
        { key: "hp", label: "HP if Finance", val: hpVal },
        { key: "std", label: "Std Acc", val: stdAccTotal },
        { key: "opt", label: "Optional Acc", val: optAccTotal },
        { key: "gear", label: "Riding Gear", val: Math.max(0, ridingGearAmt) },
        { key: "ew", label: "EW", val: ewVal },
        { key: "rsa", label: "RSA", val: rsaVal },
        { key: "disc", label: "Discount (Overall)", val: Math.max(0, discount) },
      ],
      accessories,
      receipts:
        bookingAmt > 0
          ? [{ receiptNo: "R1", label: "R1", date: today, mode: "Online", amount: bookingAmt, uploaded: false }]
          : savedRecord?.receipts || [],
      docs: savedRecord?.docs || buildDocs(ch, [], bookingType),
      approvals: savedRecord?.approvals || {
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
  }

  // Option B Auto-Save on Step 1 (Name + 10-digit Mobile entered & no unconfirmed duplicate)
  useEffect(() => {
    if (savedRecord || creatingRef.current) return;
    if (!firstName.trim() || cleanPhone.length !== 10) return;
    const dup = checkBookingDuplicates({ phone: cleanPhone }, existingBookings);
    if (dup.phoneMatches.length > 0 && confirmedDupPhoneRef.current !== cleanPhone) return;

    const timer = setTimeout(() => {
      if (creatingRef.current || savedRecord) return;
      creatingRef.current = true;
      const rec = buildRecord();
      addBooking(rec);
      setSavedRecord(rec);
      setDupAudit([]);
      creatingRef.current = false;
    }, 550);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstName, cleanPhone, savedRecord]);

  // Continuous debounced sync: keep DB updated as user fills remaining Step 1 & Step 2 fields
  useEffect(() => {
    if (!savedRecord || step === 3) return;
    const timer = setTimeout(() => {
      const updated = buildRecord(savedRecord.bookingNo, savedRecord.id);
      replaceBookingLocal(savedRecord.bookingNo, () => updated);
      void fetch("/api/v2/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking: updated }),
      }).catch(() => {});
    }, 900);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    savedRecord?.bookingNo, step, bookingDate, salesExec, passing, bookingType,
    firstName, middleName, lastName, address, email, pinCode, age, pan,
    nominee, nomineeRelationship, branch, selectedCode, color, chassisNo, engineNo,
    payMode, financier, ridingGearItem, ridingGearAmt, discount, bookingAmt, waitConfirmed,
  ]);

  async function handleSaveAndFinish() {
    if (vehDup.chassisConflict) {
      setErr(`Duplicate Chassis No.! Already used on ${vehDup.chassisConflict.bookingNo}.`);
      return;
    }
    if (vehDup.engineConflict) {
      setErr(`Duplicate Engine No.! Already used on ${vehDup.engineConflict.bookingNo}.`);
      return;
    }
    if (waitDays > 0 && !waitConfirmed) {
      setErr(`Please tick to confirm you informed the customer about the ${waitDays}-day waiting period.`);
      return;
    }
    setSaving(true);
    setErr("");
    try {
      const rec = buildRecord(savedRecord?.bookingNo, savedRecord?.id);
      const res = await fetch("/api/v2/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking: rec }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setErr(d.error || "Could not save booking. Please retry.");
        return;
      }
      if (savedRecord) {
        replaceBookingLocal(savedRecord.bookingNo, () => rec);
      } else {
        addBooking(rec);
      }
      setSavedRecord(rec);
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      setStep(3);
    } catch {
      setErr("Network error while saving booking.");
    } finally {
      setSaving(false);
    }
  }

  // Back-button support: close sheets first, then step back cleanly inside Mobile New Booking
  useBackHandler(accModal !== null, () => setAccModal(null));
  useBackHandler(dupModal !== null, () => setDupModal(null));
  useBackHandler(step === 2 && accModal === null && dupModal === null, () => setStep(1));

  const stdSelCnt = accessories.filter((a) => a.kind === "std" && a.checked).length;
  const optSelCnt = accessories.filter((a) => a.kind === "opt" && a.checked).length;

  return (
    <div style={{ height: "100dvh", overflowY: "auto", background: "#eef2f6", display: "flex", flexDirection: "column", fontFamily: "var(--yh-font)" }}>
      {step < 3 && (
        <header style={{ background: "linear-gradient(135deg, #a6001f 0%, #c80025 100%)", color: "#fff", padding: "12px 14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 500, opacity: 0.94 }}>
            <button
              type="button"
              onClick={() => (step === 1 ? onCancel() : setStep(1))}
              style={{ background: "transparent", border: "none", color: "#fff", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 500, cursor: "pointer", padding: 0 }}
            >
              ← {step === 1 ? "Back" : "Customer"}
            </button>
            <span>STEP {step} OF 2</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 4 }}>
            <span style={{ fontSize: "calc(17px * var(--yh-scale))", fontWeight: 600 }}>
              {step === 1 ? "Customer Details" : "Model & Accessories"}
            </span>
            <span
              style={{
                fontSize: "calc(10px * var(--yh-scale))",
                fontWeight: 600,
                padding: "2px 8px",
                borderRadius: 99,
                background: savedRecord ? "#dcfce7" : "#fef3c7",
                color: savedRecord ? "#166534" : "#92400e",
                whiteSpace: "nowrap",
              }}
            >
              {savedRecord ? `SAVED · ${savedRecord.bookingNo}` : "DRAFT · Auto-save"}
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, marginTop: 8 }}>
            <div style={{ height: 4, borderRadius: 99, background: "#fff" }} />
            <div style={{ height: 4, borderRadius: 99, background: step >= 2 ? "#fff" : "rgba(255,255,255,0.32)" }} />
          </div>
        </header>
      )}

      <div style={{ padding: 12, maxWidth: 480, width: "100%", margin: "0 auto", flex: 1, display: "grid", gap: 10, alignContent: "start" }}>
        {/* STEP 1: CUSTOMER DETAILS (EXACT TAB 1 ORDER 1 -> 11) */}
        {step === 1 && (
          <>
            <div style={cardStyle}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Date</label>
                  <input style={baseInpStyle} value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} placeholder="DD-MM-YYYY" />
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Sales Exec</label>
                  <input style={baseInpStyle} value={salesExec} onChange={(e) => setSalesExec(e.target.value)} placeholder="e.g. Sales Rep" />
                </div>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}><span style={numBadgeStyle}>1</span>Passing</label>
                  <select style={baseInpStyle} value={passing} onChange={(e) => setPassing(e.target.value as PassingTick)}>
                    <option value="MH-61">MH-61</option>
                    <option value="BH">BH Series</option>
                    <option value="MH-14">MH-14</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}><span style={numBadgeStyle}>2</span>Purchase</label>
                  <select style={baseInpStyle} value={bookingType} onChange={(e) => setBookingType(e.target.value as BookingType)}>
                    <option value="Normal">Normal</option>
                    <option value="CSD">CSD Defence</option>
                    <option value="Corporate">Corporate</option>
                    <option value="BH">BH</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gap: 3 }}>
                <label style={lblStyle}><span style={numBadgeStyle}>3</span>Name</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                  <input style={missStyle(!firstName.trim())} placeholder="First" value={firstName} onChange={(e) => setFirstName(e.target.value.toUpperCase())} />
                  <input style={baseInpStyle} placeholder="Middle" value={middleName} onChange={(e) => setMiddleName(e.target.value.toUpperCase())} />
                  <input style={baseInpStyle} placeholder="Last" value={lastName} onChange={(e) => setLastName(e.target.value.toUpperCase())} />
                </div>
              </div>

              <div style={{ display: "grid", gap: 3 }}>
                <label style={lblStyle}><span style={numBadgeStyle}>4</span>Address</label>
                <input style={missStyle(!address.trim())} placeholder="e.g. Flat 402, Hadapsar, Pune" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>

              <div style={{ display: "grid", gap: 3 }}>
                <label style={lblStyle}><span style={numBadgeStyle}>5</span>Mobile (10 digits)</label>
                <input
                  style={missStyle(cleanPhone.length !== 10)}
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="e.g. 9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}><span style={numBadgeStyle}>6</span>Email (opt.)</label>
                  <input style={baseInpStyle} type="email" placeholder="e.g. name@mail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}><span style={numBadgeStyle}>7</span>PIN Code</label>
                  <input style={missStyle(pinCode.replace(/\D/g, "").length !== 6)} inputMode="numeric" maxLength={6} placeholder="e.g. 411001" value={pinCode} onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}><span style={numBadgeStyle}>8</span>Age</label>
                  <input style={missStyle(!Number(age))} inputMode="numeric" placeholder="e.g. 28" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 2))} />
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}><span style={numBadgeStyle}>9</span>PAN No.</label>
                  <input style={missStyle(!pan.trim())} maxLength={10} placeholder="e.g. ABCDE1234F" value={pan} onChange={(e) => setPan(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}><span style={numBadgeStyle}>10</span>Nominee Name</label>
                  <input style={missStyle(!nominee.trim())} placeholder="Full name" value={nominee} onChange={(e) => setNominee(e.target.value.toUpperCase())} />
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}><span style={numBadgeStyle}>11</span>Relationship</label>
                  <select style={missStyle(!nomineeRelationship)} value={nomineeRelationship} onChange={(e) => setNomineeRelationship(e.target.value)}>
                    <option value="">Select...</option>
                    {RELATIONSHIPS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {err && <div style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#b91c1c", fontWeight: 600 }}>{err}</div>}

            <button
              type="button"
              onClick={() => {
                setErr("");
                setStep(2);
              }}
              style={{ width: "100%", height: 44, borderRadius: 10, border: "none", background: "#c80025", color: "#fff", fontSize: "calc(14px * var(--yh-scale))", fontWeight: 600, cursor: "pointer" }}
            >
              Next: Model &amp; Accessories →
            </button>
          </>
        )}

        {/* STEP 2: MODEL, VEHICLE & ACCESSORIES (TAB 2) */}
        {step === 2 && (
          <>
            <div style={cardStyle}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "end" }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Showroom Location</label>
                  <select style={baseInpStyle} value={branch} onChange={(e) => setBranch(e.target.value)}>
                    {branches.map((b) => (
                      <option key={b.code} value={b.name}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <span
                  style={{
                    height: 36,
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "0 10px",
                    borderRadius: 8,
                    fontSize: "calc(11px * var(--yh-scale))",
                    fontWeight: 600,
                    background: isBigWingModel ? "#eff6ff" : "#fff1f3",
                    color: isBigWingModel ? "#1d4ed8" : "#c80025",
                    border: `1px solid ${isBigWingModel ? "#bfdbfe" : "#f7c7cf"}`,
                  }}
                >
                  {isBigWingModel ? "BigWing" : "RedWing"}
                </span>
              </div>

              <div style={{ display: "grid", gap: 3 }}>
                <label style={lblStyle}>Search &amp; Pick Model</label>
                <input style={baseInpStyle} placeholder="Type Activa, Shine, SP125, CB350..." value={modelSearch} onChange={(e) => setModelSearch(e.target.value)} />
                <div style={{ maxHeight: 132, overflowY: "auto", display: "grid", gap: 4 }}>
                  {filteredModels.map((m) => {
                    const sel = m.code === selectedCode;
                    return (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => {
                          setSelectedCode(m.code);
                          setColor(m.colors[0] || "");
                          setWaitConfirmed(false);
                          setErr("");
                        }}
                        style={{
                          textAlign: "left",
                          padding: "7px 9px",
                          borderRadius: 8,
                          border: `1px solid ${sel ? "#c80025" : "#e2e8f0"}`,
                          background: sel ? "#fff1f3" : "#fff",
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "calc(12.5px * var(--yh-scale))",
                          cursor: "pointer",
                        }}
                      >
                        <span><strong>{m.name}</strong> · {m.code}</span>
                        <span>{fmtINR(m.exShowroom)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Colour</label>
                  <select style={baseInpStyle} value={color} onChange={(e) => setColor(e.target.value)}>
                    <option value="">Select colour...</option>
                    {(model?.colors || []).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Ex-Showroom</label>
                  <input style={{ ...baseInpStyle, background: "#f8fafc" }} readOnly value={fmtINR(exVal)} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Chassis No.</label>
                  <input
                    style={vehDup.chassisConflict ? missStyle(true) : baseInpStyle}
                    placeholder="Optional / blank"
                    value={chassisNo}
                    onChange={(e) => setChassisNo(e.target.value.toUpperCase())}
                  />
                  {vehDup.chassisConflict && (
                    <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", color: "#b91c1c" }}>Dup: {vehDup.chassisConflict.bookingNo}</span>
                  )}
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Engine No.</label>
                  <input
                    style={vehDup.engineConflict ? missStyle(true) : baseInpStyle}
                    placeholder="Optional / blank"
                    value={engineNo}
                    onChange={(e) => setEngineNo(e.target.value.toUpperCase())}
                  />
                  {vehDup.engineConflict && (
                    <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", color: "#b91c1c" }}>Dup: {vehDup.engineConflict.bookingNo}</span>
                  )}
                </div>
              </div>
            </div>

            <div style={cardStyle}>
              <label style={lblStyle}>Payment &amp; Finance</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", border: "1px solid #cbd5e1", borderRadius: 8, overflow: "hidden", height: 34 }}>
                <button
                  type="button"
                  onClick={() => {
                    setPayMode("cash");
                    setFinancier("");
                  }}
                  style={{ border: "none", background: payMode === "cash" ? "#0f172a" : "#fff", color: payMode === "cash" ? "#fff" : "#334155", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 600, cursor: "pointer" }}
                >
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPayMode("finance")}
                  style={{ border: "none", background: payMode === "finance" ? "#0f172a" : "#fff", color: payMode === "finance" ? "#fff" : "#334155", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 600, cursor: "pointer" }}
                >
                  Finance
                </button>
              </div>
              {payMode === "finance" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div style={{ display: "grid", gap: 3 }}>
                    <label style={lblStyle}>Financier</label>
                    <select style={baseInpStyle} value={financier} onChange={(e) => setFinancier(e.target.value)}>
                      <option value="">Select financier...</option>
                      {financiers.map((f) => (
                        <option key={f.code} value={f.name}>{f.name}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: "grid", gap: 3 }}>
                    <label style={lblStyle}>HP Charges</label>
                    <input style={{ ...baseInpStyle, background: "#f8fafc" }} readOnly value={fmtINR(hpVal)} />
                  </div>
                </div>
              )}
            </div>

            <div style={cardStyle}>
              <label style={lblStyle}>Accessories (Live From Master)</label>
              <button
                type="button"
                onClick={() => setAccModal("std")}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 10px", borderRadius: 9, border: "1px solid #f3a6b4", background: "#fff5f6", color: "#c80025", fontSize: "calc(12.5px * var(--yh-scale))", fontWeight: 500, cursor: "pointer" }}
              >
                <span>Standard Accessories ({stdSelCnt} sel.)</span>
                <strong style={{ color: "#0f172a" }}>{fmtINR(stdAccTotal)} ›</strong>
              </button>
              <button
                type="button"
                onClick={() => setAccModal("opt")}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 10px", borderRadius: 9, border: "1px solid #f3a6b4", background: "#fff5f6", color: "#c80025", fontSize: "calc(12.5px * var(--yh-scale))", fontWeight: 500, cursor: "pointer" }}
              >
                <span>Optional Accessories ({optSelCnt} sel.)</span>
                <strong style={{ color: "#0f172a" }}>{fmtINR(optAccTotal)} ›</strong>
              </button>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Riding Gear Item</label>
                  <input style={baseInpStyle} placeholder="e.g. Jacket / Gloves" value={ridingGearItem} onChange={(e) => setRidingGearItem(e.target.value)} />
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Gear Amt (₹)</label>
                  <input style={baseInpStyle} type="number" min={0} value={ridingGearAmt} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setRidingGearAmt(Math.max(0, Number(e.target.value) || 0))} />
                </div>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Discount (₹)</label>
                  <input style={baseInpStyle} type="number" min={0} value={discount} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} />
                </div>
                <div style={{ display: "grid", gap: 3 }}>
                  <label style={lblStyle}>Booking Deposit (Opt. ₹)</label>
                  <input style={baseInpStyle} type="number" min={0} placeholder="Optional" value={bookingAmt || ""} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setBookingAmt(Math.max(0, Number(e.target.value) || 0))} />
                </div>
              </div>
            </div>

            {waitDays > 0 && (
              <div style={{ padding: "9px 11px", borderRadius: 10, background: "#fffbeb", border: "1px solid #f59e0b", fontSize: "calc(12px * var(--yh-scale))", color: "#92400e", display: "grid", gap: 6 }}>
                <div>
                  <strong>BigWing Waiting Period:</strong> Approx {waitDays} days · Tentative Delivery: <strong>{tentativeDeliveryDate}</strong>
                </div>
                <label style={{ display: "flex", alignItems: "flex-start", gap: 7, cursor: "pointer", color: "#78350f" }}>
                  <input type="checkbox" checked={waitConfirmed} onChange={(e) => setWaitConfirmed(e.target.checked)} style={{ marginTop: 2 }} />
                  <span>I have informed the customer about the waiting period &amp; tentative delivery date *</span>
                </label>
              </div>
            )}

            {err && <div style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#b91c1c", fontWeight: 600 }}>{err}</div>}

            <div style={{ ...cardStyle, gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(13.5px * var(--yh-scale))", fontWeight: 600 }}>
                <span>Est. Total On-Road</span>
                <span>{fmtINR(totalOnRoad)}</span>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAndFinish()}
                style={{ width: "100%", height: 44, borderRadius: 10, border: "none", background: "#c80025", color: "#fff", fontSize: "calc(14px * var(--yh-scale))", fontWeight: 600, cursor: saving ? "wait" : "pointer" }}
              >
                {saving ? "Saving…" : "Save & Finish →"}
              </button>
            </div>
          </>
        )}

        {/* STEP 3: SAVED & NEXT QUICK ACTIONS */}
        {step === 3 && savedRecord && (
          <>
            <div style={{ ...cardStyle, textAlign: "center", padding: "22px 14px", justifyItems: "center" }}>
              <div style={{ width: 50, height: 50, borderRadius: 99, background: "#dcfce7", border: "2px solid #16a34a", color: "#16a34a", display: "grid", placeItems: "center", fontSize: "calc(24px * var(--yh-scale))", fontWeight: 700 }}>
                ✓
              </div>
              <div style={{ fontSize: "calc(17px * var(--yh-scale))", fontWeight: 600 }}>Booking Saved!</div>
              <div style={{ fontSize: "calc(12.5px * var(--yh-scale))", color: "#475569" }}>
                <strong>{savedRecord.bookingNo}</strong> · {savedRecord.name} {savedRecord.lastName}
                <br />
                {savedRecord.model || "Model pending"} · {savedRecord.branch}
                <br />
                Est. On-Road: <strong>{fmtINR(totalOnRoad)}</strong>
              </div>
            </div>

            <div style={cardStyle}>
              <button
                type="button"
                onClick={() => onScanNow(savedRecord.bookingNo)}
                style={{ width: "100%", height: 44, borderRadius: 10, border: "none", background: "#15803d", color: "#fff", fontSize: "calc(14px * var(--yh-scale))", fontWeight: 600, cursor: "pointer" }}
              >
                Scan KYC / Upload Docs Now
              </button>
              <button
                type="button"
                disabled={sendingKyc}
                onClick={async () => {
                  setSendingKyc(true);
                  try {
                    await onSendKyc(savedRecord.bookingNo, `${savedRecord.name} ${savedRecord.lastName}`.trim(), savedRecord.phone, savedRecord.model);
                  } finally {
                    setSendingKyc(false);
                  }
                }}
                style={{ width: "100%", height: 42, borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", color: "#0f172a", fontSize: "calc(13.5px * var(--yh-scale))", fontWeight: 500, cursor: "pointer" }}
              >
                {sendingKyc ? "Sending Link…" : "Send WhatsApp KYC Link"}
              </button>
              <button
                type="button"
                onClick={onCancel}
                style={{ width: "100%", height: 42, borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", color: "#475569", fontSize: "calc(13.5px * var(--yh-scale))", fontWeight: 500, cursor: "pointer" }}
              >
                Done — Back to Mobile Home
              </button>
            </div>
          </>
        )}
      </div>

      {/* Live Reusable Accessory Picker Modal */}
      <AccessoryPickerModal
        open={accModal !== null}
        kind={accModal || "std"}
        items={accessories}
        onToggle={(id, checked) =>
          setAccessories((prev) => prev.map((a) => (a.id === id ? { ...a, checked, foc: checked ? a.foc : false } : a)))
        }
        onToggleFoc={(id, foc) =>
          setAccessories((prev) => prev.map((a) => (a.id === id ? { ...a, foc } : a)))
        }
        onChangeAmount={(id, amount) =>
          setAccessories((prev) => prev.map((a) => (a.id === id ? { ...a, amount } : a)))
        }
        onClose={() => setAccModal(null)}
      />

      {/* Duplicate Phone Modal */}
      {dupModal && (
        <DuplicatePhoneModal
          phone={dupModal.phone}
          matches={dupModal.matches}
          onOpenExisting={(bookingNo) => {
            setDupModal(null);
            onScanNow(bookingNo);
          }}
          onChangeNumber={() => {
            setDupModal(null);
            confirmedDupPhoneRef.current = null;
            setPhone("");
          }}
          onConfirmProceed={() => {
            confirmedDupPhoneRef.current = dupModal.phone;
            setDupAudit([
              {
                id: `aud-${Date.now()}-dup-ph`,
                at: new Date().toISOString(),
                user: salesExec || "Sales Rep",
                source: "BS Mobile",
                action: "Duplicate Phone Confirmed",
                detail: `Confirmed different booking from existing: ${dupModal.matches.map((m) => `${m.bookingNo} (${m.model})`).join(", ")}`,
              },
            ]);
            setDupModal(null);
          }}
        />
      )}
    </div>
  );
}
