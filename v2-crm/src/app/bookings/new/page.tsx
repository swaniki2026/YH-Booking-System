"use client";

import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import { buildDocs, generateBookingNo, todayDDMMYYYY } from "@/lib/model-master";
import type { BookingRecord, RtoPassingType } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";

const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

export default function NewBookingPage() {
  const { models, branches, addBooking } = useV2Store();
  const router = useRouter();
  const modelList = Object.values(models).filter((m) => m.active);
  const branchList = Object.values(branches).filter((b) => b.active);
  const firstModel = modelList[0];

  const [selectedCode, setSelectedCode] = useState(firstModel.code);
  const [rtoType, setRtoType] = useState<RtoPassingType>("Individual");
  const [branch, setBranch] = useState(branchList[0]?.name || "Wakad Main");
  const [salesExec, setSalesExec] = useState("Manager");
  const [bookingDate, setBookingDate] = useState(() => todayDDMMYYYY());

  useEffect(() => {
    try {
      const u = window.localStorage.getItem("yh_v2_logged_in_user_v1");
      if (u) setSalesExec(u);
    } catch {
      // Ignore storage errors
    }
  }, []);
  const [name, setName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pan, setPan] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Pune");
  const [pinCode, setPinCode] = useState("411040");
  const [age, setAge] = useState(35);
  const [nominee, setNominee] = useState("");
  const [color, setColor] = useState(firstModel.colors[0] || "BLACK");
  const [chassisNo, setChassisNo] = useState("8812");
  const [engineNo, setEngineNo] = useState("JC83E99120");
  const [financier, setFinancier] = useState("TATA CAPITAL");
  const [bookingAmt, setBookingAmt] = useState(25000);

  const mm = models[selectedCode] ?? firstModel;
  const rtoVal = rtoType === "Company" ? mm.rtoComp : rtoType === "BH" ? mm.rtoBh : mm.rtoInd;
  const pricing = [
    { key: "ex", label: "Ex-Showroom", val: mm.exShowroom },
    { key: "rto", label: "RTO", val: rtoVal },
    { key: "ins", label: "Insurance", val: mm.insurance },
    { key: "hp", label: "HP if Finance", val: mm.hypo },
    { key: "std", label: "Std Acc", val: mm.std },
    { key: "opt", label: "Optional Acc", val: mm.opt },
    { key: "gear", label: "Riding Gear", val: mm.helmets },
    { key: "ew", label: "EW", val: mm.ew },
    { key: "rsa", label: "RSA", val: mm.rsa },
    { key: "srv", label: "Srv Charges", val: 1000 },
  ];
  const totalOnRoad = pricing.reduce((s, p) => s + p.val, 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const today = bookingDate || todayDDMMYYYY();
    const ch = (chassisNo || "8812").trim().toUpperCase();
    const record: BookingRecord = {
      id: Date.now(),
      bookingNo: generateBookingNo(Math.floor(1 + Math.random() * 900), today, lastName || name),
      bookingDate: today,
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
      age,
      phone: phone.trim(),
      nominee: nominee.trim(),
      mode: financier === "CASH" ? "CASH" : `CASH / FIN - ${financier}`,
      financier,
      loanAmount: Math.max(0, totalOnRoad - mm.downpayment),
      downPayment: mm.downpayment,
      hypothecation: financier === "CASH" ? "No" : `Yes (${financier})`,
      model: mm.code,
      variant: mm.cc,
      color: color.toUpperCase(),
      chassisNo: ch,
      engineNo: engineNo.trim().toUpperCase(),
      keyNo: `K-${ch}`,
      rtoCode: "MH-12",
      rtoType,
      stageHistory: `Created ${today} (${mm.code} · ${rtoType} RTO)`,
      pricing,
      receipts: bookingAmt > 0 ? [{ label: "Recp 1", date: today, mode: "Online", amount: bookingAmt, uploaded: false }] : [],
      docs: buildDocs(ch, []),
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
    addBooking(record);
    router.push("/");
  }

  return (
    <V2PageShell
      title="New Booking"
      subtitle="Pulls pricing, RTO slabs, accessories, and finance plans directly from Model Master."
    >
      <form onSubmit={handleSubmit} autoComplete="off" className="v2-card" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "10px 12px", background: "#F8FAFC" }}>
        <div className="modal-section-hdr">Model Master Selection (Auto-Fills Pricing)</div>
        <div className="form-field span2">
          <label className="form-label">Select Model from Master</label>
          <select
            className="form-input"
            value={selectedCode}
            onChange={(e) => {
              const next = models[e.target.value];
              setSelectedCode(e.target.value);
              if (next?.colors[0]) setColor(next.colors[0]);
            }}
          >
            {modelList.map((m) => (
              <option key={m.code} value={m.code}>
                {m.code} — {m.name} ({m.group} · {m.cc})
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label className="form-label">RTO Passing Type</label>
          <select className="form-input" value={rtoType} onChange={(e) => setRtoType(e.target.value as RtoPassingType)}>
            <option value="Individual">Individual RTO ({fmtINR(mm.rtoInd)})</option>
            <option value="Company">RTO Company ({fmtINR(mm.rtoComp)})</option>
            <option value="BH">RTO BH Passing ({fmtINR(mm.rtoBh)})</option>
          </select>
        </div>
        <div className="form-field">
          <label className="form-label">Color</label>
          <select className="form-input" value={color} onChange={(e) => setColor(e.target.value)}>
            {mm.colors.map((col) => (
              <option key={col} value={col}>{col}</option>
            ))}
          </select>
        </div>

        <div className="modal-section-hdr">Customer Details (Autofill Suppressed)</div>
        <div className="form-field">
          <label className="form-label">First Name *</label>
          <input required name="new_first" autoComplete="new-password" data-lpignore="true" className="form-input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Middle Name</label>
          <input name="new_mid" autoComplete="new-password" data-lpignore="true" className="form-input" value={middleName} onChange={(e) => setMiddleName(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Last Name</label>
          <input name="new_last" autoComplete="new-password" data-lpignore="true" className="form-input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Mobile Number *</label>
          <input required name="new_phone" autoComplete="new-password" data-lpignore="true" className="form-input tabular" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Email</label>
          <input name="new_email" autoComplete="new-password" data-lpignore="true" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">PAN</label>
          <input name="new_pan" autoComplete="new-password" className="form-input tabular" value={pan} onChange={(e) => setPan(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">PIN Code</label>
          <input name="new_pin" autoComplete="new-password" className="form-input tabular" value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Age</label>
          <input type="number" className="form-input tabular" value={age} onChange={(e) => setAge(Number(e.target.value) || 0)} />
        </div>
        <div className="form-field span2">
          <label className="form-label">Address</label>
          <input name="new_addr" autoComplete="new-password" className="form-input" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">City</label>
          <input className="form-input" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Nominee</label>
          <input className="form-input" value={nominee} onChange={(e) => setNominee(e.target.value)} />
        </div>

        <div className="modal-section-hdr">Dealership, Finance &amp; Auto On-Road Summary</div>
        <div className="form-field">
          <label className="form-label">Branch</label>
          <select className="form-input" value={branch} onChange={(e) => setBranch(e.target.value)}>
            {branchList.map((br) => (
              <option key={br.code} value={br.name}>{br.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label className="form-label">Sales Executive</label>
          <input className="form-input" value={salesExec} onChange={(e) => setSalesExec(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Chassis / Engine No.</label>
          <div style={{ display: "flex", gap: 6 }}>
            <input className="form-input tabular" value={chassisNo} onChange={(e) => setChassisNo(e.target.value)} placeholder="Chassis" />
            <input className="form-input tabular" value={engineNo} onChange={(e) => setEngineNo(e.target.value)} placeholder="Engine" />
          </div>
        </div>
        <div className="form-field">
          <label className="form-label">Financier / Booking Amt (₹)</label>
          <div style={{ display: "flex", gap: 6 }}>
            <input className="form-input" value={financier} onChange={(e) => setFinancier(e.target.value)} />
            <input type="number" className="form-input tabular" value={bookingAmt} onChange={(e) => setBookingAmt(Number(e.target.value) || 0)} />
          </div>
        </div>
        <div className="form-field">
          <label className="form-label">Total On-Road (AUTO)</label>
          <input className="form-input tabular" value={fmtINR(totalOnRoad)} disabled />
        </div>
        <div className="form-field">
          <label className="form-label">Master Downpayment</label>
          <input className="form-input tabular" value={fmtINR(mm.downpayment)} disabled />
        </div>
        <div className="form-field span2">
          <label className="form-label">Master EMI Options (24m / 36m / 48m)</label>
          <input className="form-input tabular" value={`₹${mm.emi24} / ₹${mm.emi36} / ₹${mm.emi48}`} disabled />
        </div>

        <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 6 }}>
          <button type="submit" className="btn-modal save">
            Create Booking &amp; Open in Cockpit
          </button>
        </div>
      </form>
    </V2PageShell>
  );
}
