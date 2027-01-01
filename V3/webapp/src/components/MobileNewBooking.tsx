"use client";

import React, { useMemo, useState } from "react";
import {
  buildAccessoriesForBooking,
  buildDocs,
  generateBookingNo,
  isCashBooking,
  todayDDMMYYYY,
} from "@/lib/model-master";
import { calcTentativeDeliveryDate } from "@/lib/ui-helpers";
import { checkBookingDuplicates } from "@/lib/duplicate-check";
import type { BookingRecord, BookingType, PassingTick, RtoPassingType } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";

const fmtINR = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

interface Props {
  onCancel: () => void;
  onScanNow: (bookingNo: string) => void;
  onSendKyc: (bookingNo: string, customerName: string, phone: string, model: string) => Promise<void>;
}

const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 14,
  padding: 13,
  display: "flex",
  flexDirection: "column",
  gap: 10,
};

const lblStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: "#64748b",
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  marginBottom: 4,
  display: "block",
};

const inpStyle: React.CSSProperties = {
  width: "100%",
  height: 42,
  border: "1px solid #e5e7eb",
  borderRadius: 10,
  padding: "0 12px",
  fontFamily: "inherit",
  fontSize: 14.5,
  color: "#111827",
  background: "#fff",
  outline: "none",
};

export function MobileNewBooking({ onCancel, onScanNow, onSendKyc }: Props) {
  const { bookings: existingBookings, models: modelsMap, branches: branchesMap, financiers: financiersMap, accessoryMaster } = useV2Store();
  const models = useMemo(
    () => Object.values(modelsMap).filter((m) => m.active),
    [modelsMap]
  );
  const branches = useMemo(
    () => Object.values(branchesMap).filter((b) => b.active),
    [branchesMap]
  );
  const financiers = useMemo(
    () => Object.values(financiersMap).filter((f) => f.active),
    [financiersMap]
  );

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [bookingType, setBookingType] = useState<BookingType>("Normal");
  const [modelSearch, setModelSearch] = useState("");
  const [selectedCode, setSelectedCode] = useState(models[0]?.code || "");
  const [color, setColor] = useState(models[0]?.colors?.[0] || "");
  const [branch, setBranch] = useState(branches[0]?.name || "");
  const [passing, setPassing] = useState<PassingTick>("MH-61");

  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [pan, setPan] = useState("");
  const [address, setAddress] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [city, setCity] = useState("");

  const [financier, setFinancier] = useState("");
  const [bookingAmt, setBookingAmt] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [waitConfirmed, setWaitConfirmed] = useState(false);
  const [secondVehicleConfirmed, setSecondVehicleConfirmed] = useState(false);
  const [corpOverride, setCorpOverride] = useState(false);
  const [created, setCreated] = useState<BookingRecord | null>(null);
  const [sendingKyc, setSendingKyc] = useState(false);

  const dupCheck = useMemo(
    () => checkBookingDuplicates({ phone, bookingType }, existingBookings),
    [phone, bookingType, existingBookings]
  );

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) return models.slice(0, 12);
    return models
      .filter((m) => `${m.name} ${m.code} ${m.group}`.toLowerCase().includes(q))
      .slice(0, 12);
  }, [models, modelSearch]);

  const model = models.find((m) => m.code === selectedCode) || models[0];
  const isBigWingModel = Boolean(model && model.segment.toLowerCase().includes("bigwing"));
  const waitDays = isBigWingModel ? Math.max(0, Math.floor(Number(model?.waitingPeriodDays) || 0)) : 0;
  const tentativeDeliveryDate = waitDays > 0 ? calcTentativeDeliveryDate(todayDDMMYYYY(), waitDays) : "";
  const isCsd = bookingType === "CSD";
  const rtoType: RtoPassingType =
    passing === "BH" || isCsd ? "BH" : bookingType === "Corporate" ? "Company" : "Individual";
  const exVal = isCsd && model?.csdExShowroom ? model.csdExShowroom : model?.exShowroom || 0;
  const rtoVal =
    rtoType === "BH" ? model?.rtoBh || 0 : rtoType === "Company" ? model?.rtoComp || 0 : model?.rtoInd || 0;
  const insVal = model?.insurance || 0;
  const isCash = isCashBooking(financier);
  const hpVal = isCash ? 0 : model?.hypo || 0;
  const stdVal = model?.std || 0;
  const ewVal = model?.ew || 0;
  const totalOnRoad = Math.max(0, exVal + rtoVal + insVal + hpVal + stdVal + ewVal - Math.max(0, discount));
  const estBalance = Math.max(0, totalOnRoad - Math.max(0, bookingAmt));

  async function handleCreate() {
    if (!model) return;
    if (waitDays > 0 && !waitConfirmed) {
      setErr(`Mandatory: Tick to confirm you informed the customer about the ${waitDays}-day waiting period.`);
      return;
    }
    if (dupCheck.requiresSecondVehicleConfirm && !secondVehicleConfirmed) {
      setErr("Please go back and confirm this is the customer's 2nd vehicle booking.");
      return;
    }
    if (dupCheck.exceedsTwoVehicleLimit && !(dupCheck.canCorporateOverride && corpOverride)) {
      setErr("Limit reached: This mobile number already has 2 active bookings (Corporate override required).");
      return;
    }
    setSaving(true);
    setErr("");
    try {
      const today = todayDDMMYYYY();
      const ch = String(Math.floor(1000 + Math.random() * 9000));
      const record: BookingRecord = {
        id: Date.now(),
        bookingNo: generateBookingNo(Math.floor(1 + Math.random() * 900), today, lastName || firstName),
        bookingDate: today,
        waitingPeriod: waitDays > 0 ? `${waitDays} days` : undefined,
        waitingPeriodDays: waitDays > 0 ? waitDays : undefined,
        tentativeDeliveryDate: waitDays > 0 ? tentativeDeliveryDate : undefined,
        waitingPeriodConfirmed: waitDays > 0 ? waitConfirmed : undefined,
        waitingPeriodConfirmedAt: waitDays > 0 && waitConfirmed ? new Date().toISOString() : undefined,
        bookingType,
        branch,
        businessLine: model.segment,
        salesExec: "Sales Rep",
        ageingDays: 0,
        name: firstName.trim().toUpperCase(),
        middleName: middleName.trim().toUpperCase(),
        lastName: lastName.trim().toUpperCase(),
        email: "",
        pan: pan.trim().toUpperCase(),
        city: city.trim(),
        address: address.trim().toUpperCase(),
        pinCode: pinCode.trim(),
        age: 0,
        phone: phone.trim(),
        nominee: "",
        mode: isCash ? "CASH" : `CASH / FIN - ${financier}`,
        financier: isCash ? "CASH" : financier,
        loanAmount: isCash ? 0 : Math.max(0, totalOnRoad - (model.downpayment || 0)),
        downPayment: isCash ? totalOnRoad : model.downpayment || 0,
        hypothecation: isCash ? "No" : `Yes (${financier})`,
        model: model.code,
        variant: model.cc,
        color: (color || model.colors[0] || "").toUpperCase(),
        chassisNo: ch,
        engineNo: "",
        keyNo: `K-${ch}`,
        rtoCode: passing === "BH" || isCsd ? "BH" : passing,
        rtoType,
        passingType: passing === "BH" || isCsd ? "BH" : passing,
        stageHistory: `Created on Mobile Assist ${today} (${model.code} · ${bookingType})`,
        auditLog: [
          ...(dupCheck.requiresSecondVehicleConfirm && secondVehicleConfirmed
            ? [
                {
                  id: `aud-${Date.now()}-2v`,
                  at: new Date().toISOString(),
                  user: "Sales Rep",
                  source: "BS Mobile" as const,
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
                  user: "Manager",
                  source: "BS Mobile" as const,
                  action: "Corporate Override",
                  detail: `Approved 3rd+ vehicle for mobile ${phone.trim()} (${dupCheck.phoneMatches.length} existing)`,
                },
              ]
            : []),
        ],
        pricing: [
          { key: "ex", label: "Ex-Showroom", val: exVal },
          { key: "rto", label: "RTO", val: rtoVal },
          { key: "ins", label: "Insurance", val: insVal },
          { key: "hp", label: "HP if Finance", val: hpVal },
          { key: "std", label: "Std Acc", val: stdVal },
          { key: "opt", label: "Optional Acc", val: 0 },
          { key: "gear", label: "Riding Gear", val: model.helmets || 0 },
          { key: "ew", label: "EW", val: ewVal },
          { key: "rsa", label: "RSA", val: model.rsa || 0 },
          { key: "srv", label: "Srv Charges", val: 1000 },
          { key: "disc", label: "Discount (Overall)", val: Math.max(0, discount) },
        ],
        receipts:
          bookingAmt > 0
            ? [{ receiptNo: "R1", label: "R1", date: today, mode: "Online", amount: bookingAmt, uploaded: false }]
            : [],
        accessories: buildAccessoriesForBooking(model.code, model.segment, accessoryMaster),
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

      const res = await fetch("/api/v2/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking: record,
          corporateOverride: dupCheck.canCorporateOverride && corpOverride ? true : undefined,
        }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setErr(d.error || "Could not save booking. Please retry.");
        return;
      }
      setCreated(record);
      setStep(4);
    } catch {
      setErr("Network error while saving booking.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ height: "100dvh", overflowY: "auto", background: "#f7f8fa", display: "flex", flexDirection: "column" }}>
      {step < 4 && (
        <header style={{ background: "linear-gradient(135deg, #a6001f 0%, #c80025 100%)", color: "#fff", padding: "14px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 600, opacity: 0.92 }}>
            <button
              type="button"
              onClick={() => (step === 1 ? onCancel() : setStep((step - 1) as 1 | 2))}
              style={{ background: "transparent", border: "none", color: "#fff", fontSize: 12.5, fontWeight: 600, cursor: "pointer", padding: 0 }}
            >
              ← {step === 1 ? "Back" : "Previous"}
            </button>
            <span>STEP {step} OF 3</span>
          </div>
          <div style={{ fontSize: 19, fontWeight: 600, marginTop: 4 }}>
            {step === 1 ? "Vehicle & Model" : step === 2 ? "Customer Details" : "Payment & Summary"}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginTop: 10 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{ height: 5, borderRadius: 99, background: step >= i ? "#fff" : "rgba(255,255,255,0.32)" }} />
            ))}
          </div>
        </header>
      )}

      <div style={{ padding: 14, maxWidth: 480, width: "100%", margin: "0 auto", flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
        {step === 1 && (
          <>
            <div style={cardStyle}>
              <span style={lblStyle}>Booking Type</span>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(["Normal", "CSD", "Corporate", "BH"] as BookingType[]).map((bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => setBookingType(bt)}
                    style={{
                      height: 34,
                      padding: "0 12px",
                      borderRadius: 99,
                      border: `1px solid ${bookingType === bt ? "#c80025" : "#e5e7eb"}`,
                      background: bookingType === bt ? "#c80025" : "#fff",
                      color: bookingType === bt ? "#fff" : "#334155",
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    {bt === "BH" ? "BH Series" : bt}
                  </button>
                ))}
              </div>
            </div>

            <div style={cardStyle}>
              <div>
                <label style={lblStyle}>Search Model *</label>
                <input
                  style={inpStyle}
                  placeholder="Type Activa, SP 125, Shine, CB350…"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                />
              </div>
              <div style={{ maxHeight: 160, overflowY: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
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
                        padding: "8px 10px",
                        borderRadius: 10,
                        border: `1px solid ${sel ? "#c80025" : "#e5e7eb"}`,
                        background: sel ? "#fdf2f4" : "#fff",
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      <span><strong>{m.name}</strong> · {m.code}</span>
                      <strong>{fmtINR(m.exShowroom)}</strong>
                    </button>
                  );
                })}
              </div>

              <div>
                <label style={lblStyle}>Colour *</label>
                <select style={inpStyle} value={color} onChange={(e) => setColor(e.target.value)}>
                  {(model?.colors || []).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={cardStyle}>
              <div>
                <label style={lblStyle}>Showroom Branch *</label>
                <select style={inpStyle} value={branch} onChange={(e) => setBranch(e.target.value)}>
                  {branches.map((b) => (
                    <option key={b.code} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <span style={lblStyle}>RTO Passing</span>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(["MH-61", "BH", "MH-14", "Other"] as PassingTick[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPassing(p)}
                      style={{
                        height: 32,
                        padding: "0 12px",
                        borderRadius: 99,
                        border: `1px solid ${passing === p ? "#c80025" : "#e5e7eb"}`,
                        background: passing === p ? "#c80025" : "#fff",
                        color: passing === p ? "#fff" : "#334155",
                        fontSize: 12.5,
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              style={{ width: "100%", height: 48, borderRadius: 12, border: "none", background: "#c80025", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
            >
              Next: Customer Details →
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div style={cardStyle}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
                <div><label style={lblStyle}>First Name *</label><input style={inpStyle} value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="ROHAN" /></div>
                <div><label style={lblStyle}>Last Name *</label><input style={inpStyle} value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="DESHMUKH" /></div>
              </div>
              <div><label style={lblStyle}>Middle Name</label><input style={inpStyle} value={middleName} onChange={(e) => setMiddleName(e.target.value)} placeholder="Optional" /></div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
                <div>
                  <label style={lblStyle}>WhatsApp Mobile *</label>
                  <input
                    style={inpStyle}
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setSecondVehicleConfirmed(false);
                      setCorpOverride(false);
                      setErr("");
                    }}
                    placeholder="9822044123"
                  />
                </div>
                <div><label style={lblStyle}>PAN No.</label><input style={inpStyle} value={pan} onChange={(e) => setPan(e.target.value.toUpperCase())} placeholder="ABCDE1234F" /></div>
              </div>

              {dupCheck.requiresSecondVehicleConfirm && (
                <div style={{ background: secondVehicleConfirmed ? "#f0fdf4" : "#fffbeb", border: `1.5px solid ${secondVehicleConfirmed ? "#86efac" : "#f59e0b"}`, borderRadius: 10, padding: "9px 11px", display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#92400e" }}>
                    ⚠️ Existing customer: 1 active booking ({dupCheck.phoneMatches[0].bookingNo} · {dupCheck.phoneMatches[0].model})
                  </div>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, fontWeight: 600, color: "#1e293b", lineHeight: 1.35 }}>
                    <input
                      type="checkbox"
                      checked={secondVehicleConfirmed}
                      onChange={(e) => {
                        setSecondVehicleConfirmed(e.target.checked);
                        if (e.target.checked) setErr("");
                      }}
                      style={{ width: 17, height: 17, marginTop: 1, accentColor: "#16a34a", flexShrink: 0 }}
                    />
                    <span>I confirm this is the customer&apos;s 2nd vehicle booking. *</span>
                  </label>
                </div>
              )}

              {dupCheck.exceedsTwoVehicleLimit && (
                <div style={{ background: "#fef2f2", border: "1.5px solid #dc2626", borderRadius: 10, padding: "9px 11px", display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#991b1b" }}>
                    🚫 Limit reached: {dupCheck.phoneMatches.length} active bookings ({dupCheck.phoneMatches.map((m) => m.bookingNo).join(", ")}). Max 2 per customer.
                  </div>
                  {dupCheck.canCorporateOverride ? (
                    <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, fontWeight: 600, color: "#7f1d1d", lineHeight: 1.35 }}>
                      <input
                        type="checkbox"
                        checked={corpOverride}
                        onChange={(e) => {
                          setCorpOverride(e.target.checked);
                          if (e.target.checked) setErr("");
                        }}
                        style={{ width: 17, height: 17, marginTop: 1, accentColor: "#dc2626", flexShrink: 0 }}
                      />
                      <span>Manager / Admin Corporate Override for 3rd+ vehicle.</span>
                    </label>
                  ) : (
                    <div style={{ fontSize: 11.5, color: "#7f1d1d" }}>
                      Switch Booking Type to <strong>Corporate</strong> for Manager/Admin override.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={cardStyle}>
              <div><label style={lblStyle}>Full Address</label><input style={inpStyle} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Flat, Society, Road, Area" /></div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
                <div><label style={lblStyle}>PIN Code</label><input style={inpStyle} value={pinCode} onChange={(e) => setPinCode(e.target.value)} /></div>
                <div><label style={lblStyle}>City</label><input style={inpStyle} value={city} onChange={(e) => setCity(e.target.value)} /></div>
              </div>
            </div>

            {err && <div style={{ fontSize: 12.5, color: "#b91c1c", fontWeight: 600 }}>{err}</div>}

            <button
              type="button"
              onClick={() => {
                if (!firstName.trim() || !phone.trim()) {
                  setErr("Please enter First Name and Mobile Number.");
                  return;
                }
                if (dupCheck.requiresSecondVehicleConfirm && !secondVehicleConfirmed) {
                  setErr("Please tick the checkbox confirming this is the customer's 2nd vehicle.");
                  return;
                }
                if (dupCheck.exceedsTwoVehicleLimit && !(dupCheck.canCorporateOverride && corpOverride)) {
                  setErr("Limit reached: Maximum 2 active bookings allowed per mobile number (except Corporate override).");
                  return;
                }
                setErr("");
                setStep(3);
              }}
              style={{ width: "100%", height: 48, borderRadius: 12, border: "none", background: "#c80025", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
            >
              Next: Payment &amp; Summary →
            </button>
          </>
        )}

        {step === 3 && (
          <>
            <div style={cardStyle}>
              <div>
                <label style={lblStyle}>Payment / Financier</label>
                <select style={inpStyle} value={financier} onChange={(e) => setFinancier(e.target.value)}>
                  <option value="">Cash / Self</option>
                  {financiers.map((f) => (
                    <option key={f.code} value={f.name}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
                <div><label style={lblStyle}>Booking Amt (₹)</label><input style={inpStyle} type="number" min={0} value={bookingAmt} onChange={(e) => setBookingAmt(Math.max(0, Number(e.target.value) || 0))} /></div>
                <div><label style={lblStyle}>Discount (₹)</label><input style={inpStyle} type="number" min={0} value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} /></div>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ padding: "10px 12px", borderRadius: 11, background: estBalance > bookingAmt ? "#dcfce7" : "#166534", color: estBalance > bookingAmt ? "#166534" : "#fff" }}>
                  <div style={{ fontSize: 10.5, fontWeight: 600, textTransform: "uppercase" }}>Booking Paid</div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{fmtINR(bookingAmt)}</div>
                </div>
                <div style={{ padding: "10px 12px", borderRadius: 11, background: estBalance > bookingAmt ? "#b91c1c" : "#fee2e2", color: estBalance > bookingAmt ? "#fff" : "#991b1b" }}>
                  <div style={{ fontSize: 10.5, fontWeight: 600, textTransform: "uppercase" }}>Est. Balance</div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{fmtINR(estBalance)}</div>
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, padding: "4px 0", borderBottom: "1px solid #f1f5f9" }}><span>Ex-Showroom</span><strong>{fmtINR(exVal)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, padding: "4px 0", borderBottom: "1px solid #f1f5f9" }}><span>RTO ({passing})</span><strong>{fmtINR(rtoVal)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, padding: "4px 0", borderBottom: "1px solid #f1f5f9" }}><span>Insurance</span><strong>{fmtINR(insVal)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, padding: "4px 0", borderBottom: "1px solid #f1f5f9" }}><span>Std Acc + EW</span><strong>{fmtINR(stdVal + ewVal)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 700, paddingTop: 6, borderTop: "1.5px solid #111827" }}><span>Total On-Road</span><span>{fmtINR(totalOnRoad)}</span></div>
            </div>

            {waitDays > 0 && (
              <div
                style={{
                  background: waitConfirmed ? "#f0fdf4" : "#fffbeb",
                  border: `1.5px solid ${waitConfirmed ? "#86efac" : "#fcd34d"}`,
                  borderRadius: 12,
                  padding: "11px 12px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 13, color: "#0f172a" }}>
                    Tentative Delivery: <span style={{ color: "#c80025" }}>{tentativeDeliveryDate}</span>
                  </strong>
                  <span style={{ fontSize: 10.5, fontWeight: 700, background: "#0f172a", color: "#fff", padding: "2px 7px", borderRadius: 99 }}>
                    {waitDays}d wait
                  </span>
                </div>
                <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 12.5, fontWeight: 600, color: "#1e293b", lineHeight: 1.4 }}>
                  <input
                    type="checkbox"
                    checked={waitConfirmed}
                    onChange={(e) => {
                      setWaitConfirmed(e.target.checked);
                      if (e.target.checked) setErr("");
                    }}
                    style={{ width: 18, height: 18, marginTop: 1, accentColor: "#16a34a", flexShrink: 0 }}
                  />
                  <span>
                    I have informed the customer that currently we are running at <strong>{waitDays} days</strong> of waiting period for this model from the Date of Booking. *
                  </span>
                </label>
              </div>
            )}

            {err && <div style={{ fontSize: 12.5, color: "#b91c1c", fontWeight: 600 }}>{err}</div>}

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleCreate()}
              style={{ width: "100%", height: 48, borderRadius: 12, border: "none", background: "#166534", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer", opacity: saving ? 0.7 : 1 }}
            >
              {saving ? "Saving Booking…" : "✓ Create Booking"}
            </button>
          </>
        )}

        {step === 4 && created && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 14, paddingTop: 22 }}>
            <div style={{ width: 68, height: 68, borderRadius: "50%", background: "#dcfce7", color: "#166534", border: "2px solid #86efac", display: "grid", placeItems: "center", fontSize: 34, fontWeight: 700 }}>
              ✓
            </div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Booking Created!</h1>
            <div style={{ fontSize: 13.5, color: "#64748b", marginTop: -8 }}>Synced live to Yash Honda CRM &amp; Cockpit</div>

            <div style={{ ...cardStyle, width: "100%", textAlign: "left" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#c80025", background: "#fdf2f4", border: "1px solid #fecdd3", borderRadius: 8, padding: "6px 10px", textAlign: "center" }}>
                {created.bookingNo}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}><span style={{ color: "#64748b" }}>Customer</span><strong>{created.name} {created.lastName}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}><span style={{ color: "#64748b" }}>Mobile</span><strong>{created.phone}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}><span style={{ color: "#64748b" }}>Vehicle</span><strong>{model?.name}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}><span style={{ color: "#64748b" }}>Total On-Road</span><strong>{fmtINR(totalOnRoad)}</strong></div>
            </div>

            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10, marginTop: "auto" }}>
              <button
                type="button"
                onClick={() => onScanNow(created.bookingNo)}
                style={{ width: "100%", height: 48, borderRadius: 12, border: "none", background: "#c80025", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
              >
                📷 Scan KYC Docs Now
              </button>
              <button
                type="button"
                disabled={sendingKyc}
                onClick={async () => {
                  setSendingKyc(true);
                  await onSendKyc(created.bookingNo, created.name, created.phone, model?.name || created.model);
                  setSendingKyc(false);
                }}
                style={{ width: "100%", height: 48, borderRadius: 12, border: "none", background: "#166534", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
              >
                {sendingKyc ? "Sending Link…" : "💬 Customer KYC Link"}
              </button>
              <button
                type="button"
                onClick={onCancel}
                style={{ width: "100%", height: 44, borderRadius: 12, border: "1px solid #e5e7eb", background: "#fff", color: "#334155", fontSize: 14, fontWeight: 500, cursor: "pointer" }}
              >
                Done · Back to Search
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
