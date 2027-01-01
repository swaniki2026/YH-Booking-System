"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import type {
  AccessoryItem,
  ApprovalsState,
  BookingAuditEntry,
  BookingRecord,
  BookingType,
  DocumentItem,
  PassingTick,
  ReceiptItem,
  ReceiptMode,
  UserRole,
} from "@/lib/types";
import { computeTabCompletion } from "@/lib/tab-completion";
import { CustomerDetailsTab } from "./tabs/CustomerDetailsTab";
import { DocVaultTab } from "./tabs/DocVaultTab";
import { HsrpTab } from "./tabs/HsrpTab";
import { ModelDetailsTab } from "./tabs/ModelDetailsTab";
import { PdiTab } from "./tabs/PdiTab";
import { ReceiptsTab } from "./tabs/ReceiptsTab";
import { DuplicatePhoneModal } from "./DuplicatePhoneModal";
import { LocationFilterDropdown } from "./LocationFilterDropdown";
import { useBackHandler } from "@/lib/useBackButton";

const BookingAuditLogTab = dynamic(
  () => import("./BookingAuditLogTab").then((m) => m.BookingAuditLogTab),
  { ssr: false }
);
import { checkBookingDuplicates, isRealVehicleId, type DuplicateCheckResult } from "@/lib/duplicate-check";
import {
  buildAccessoriesForBooking,
  buildDocs,
  evaluateSmartKycAndRto,
  findModelMaster,
  formatDateDDMMYYYY,
  generateBookingNo,
  isCashBooking,
  syncDocsForBookingType,
  todayDDMMYYYY,
} from "@/lib/model-master";
import { useV2Store } from "@/lib/v2-store";
import { DocumentVault } from "./DocumentVault";
import { DatePicker } from "./DatePicker";
import type { ViewerTarget } from "./DocViewerModal";
import type { ModalType } from "./DrillDownModal";
import { HondaLogoWhite } from "./HondaLogoWhite";
import { IconDelete, IconDownload, IconUpload, IconView } from "./Icons";
import { FontScaleToggle, V2Rail } from "./V2Nav";

const DocViewerModal = dynamic(
  () => import("./DocViewerModal").then((m) => m.DocViewerModal),
  { ssr: false }
);
const DrillDownModal = dynamic(
  () => import("./DrillDownModal").then((m) => m.DrillDownModal),
  { ssr: false }
);
const PhoneQrModal = dynamic(
  () => import("./PhoneQrModal").then((m) => m.PhoneQrModal),
  { ssr: false }
);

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
    financiers,
    accessoryMaster,
    activeIdx,
    setActiveIdx,
    role,
    setRole,
    addBooking,
    updateBooking,
    replaceBookingLocal,
  } = useV2Store();

  const financierOptions = Object.values(financiers)
    .filter((f) => f.active)
    .map((f) => f.name);

  const [searchQuery, setSearchQuery] = useState("");
  const [acOpen, setAcOpen] = useState(false);
  const [kbdIdx, setKbdIdx] = useState(0);
  const [hasSelectedCustomer, setHasSelectedCustomer] = useState(true);
  const [pricingTab, setPricingTab] = useState<"pricing" | "std" | "opt">("pricing");
  const [cockpitTab, setCockpitTab] = useState<
    "cockpit" | "customer" | "model" | "receipts" | "vault" | "pdi" | "hsrp" | "log"
  >("customer");
  const [modalType, setModalType] = useState<ModalType>(null);
  const [viewerTarget, setViewerTarget] = useState<ViewerTarget | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [showFullPhone, setShowFullPhone] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const rcptFileRef = useRef<HTMLInputElement>(null);
  const [rcptUploadIdx, setRcptUploadIdx] = useState<number | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastOpenedBookingRef = useRef<string | null>(null);
  const [newDraft, setNewDraft] = useState<BookingRecord | null>(null);
  const isNewDraft = newDraft !== null;
  const creatingRef = useRef(false);
  const confirmedDupPhoneRef = useRef<string | null>(null);
  const [dupModal, setDupModal] = useState<{
    phone: string;
    matches: DuplicateCheckResult["phoneMatches"];
  } | null>(null);

  function makeBlankDraft(): BookingRecord {
    const today = todayDDMMYYYY();
    let loggedName = "";
    try {
      loggedName = window.localStorage.getItem("yh_v2_logged_in_user_v1") || "";
    } catch {
      // ignore
    }
    return {
      id: Date.now(),
      bookingNo: "NEW DRAFT",
      bookingDate: today,
      bookingType: "Normal",
      branch: "",
      businessLine: "Red Wing",
      salesExec: loggedName,
      ageingDays: 0,
      name: "",
      middleName: "",
      lastName: "",
      email: "",
      pan: "",
      city: "",
      address: "",
      pinCode: "",
      age: 0,
      phone: "",
      nominee: "",
      nomineeRelationship: "",
      mode: "CASH",
      financier: "CASH",
      loanAmount: 0,
      downPayment: 0,
      hypothecation: "No",
      selfInsurance: false,
      model: "",
      variant: "",
      color: "",
      chassisNo: "",
      engineNo: "",
      keyNo: "",
      rtoCode: "MH-61",
      rtoType: "Individual",
      passingType: "MH-61",
      stageHistory: `Draft started ${today}`,
      auditLog: [],
      pricing: [
        { key: "ex", label: "Ex-Showroom", val: 0 },
        { key: "rto", label: "RTO", val: 0 },
        { key: "ins", label: "Insurance", val: 0 },
        { key: "hp", label: "HP", val: 0 },
      ],
      accessories: buildAccessoriesForBooking("", "Red Wing", accessoryMaster),
      receipts: [],
      docs: buildDocs("", [], "Normal"),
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
  }

  function startNewBooking() {
    creatingRef.current = false;
    confirmedDupPhoneRef.current = null;
    setDupModal(null);
    setNewDraft(makeBlankDraft());
    setHasSelectedCustomer(true);
    setShowFullPhone(true);
    setCockpitTab("customer");
    setSearchQuery("");
    setAcOpen(false);
    try {
      window.history.replaceState(null, "", "/cockpit?new=1");
    } catch {
      // ignore
    }
  }

  // Restore explicit booking (?booking= or sessionStorage) -> always Tab 1,
  // or ?new=1 -> fresh blank draft on Tab 1,
  // or fall back to the user's last opened booking (never show blank search card).
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("new") === "1") {
        if (!newDraft) startNewBooking();
        return;
      }
      const urlBooking = sp.get("booking");
      const explicit = window.sessionStorage.getItem("yh_cockpit_open_booking") || urlBooking;
      const lastSaved = window.localStorage.getItem("yh_last_booking_no");
      const target = explicit || lastSaved;
      if (target) {
        const idx = customers.findIndex(
          (c) => String(c.id) === target || c.bookingNo.toLowerCase() === target.toLowerCase()
        );
        if (idx >= 0) {
          const targetBookingNo = customers[idx].bookingNo;
          setNewDraft(null);
          setActiveIdx(idx);
          setHasSelectedCustomer(true);
          window.localStorage.setItem("yh_last_booking_no", targetBookingNo);
          if (explicit && lastOpenedBookingRef.current !== targetBookingNo) {
            lastOpenedBookingRef.current = targetBookingNo;
            setCockpitTab("customer");
          } else if (!lastOpenedBookingRef.current) {
            lastOpenedBookingRef.current = targetBookingNo;
          }
          window.sessionStorage.removeItem("yh_cockpit_open_booking");
          const targetUrl = `/cockpit?booking=${encodeURIComponent(targetBookingNo)}`;
          if (window.location.pathname + window.location.search !== targetUrl) {
            window.history.replaceState(null, "", targetUrl);
          }
          return;
        }
      }
      if (customers.length > 0 && !lastOpenedBookingRef.current) {
        const firstNo = customers[0].bookingNo;
        lastOpenedBookingRef.current = firstNo;
        setActiveIdx(0);
        setHasSelectedCustomer(true);
        window.localStorage.setItem("yh_last_booking_no", firstNo);
      }
    } catch {
      // ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, setActiveIdx]);

  // Listen for "+ New booking" clicks when already on /cockpit
  useEffect(() => {
    const onNew = () => startNewBooking();
    window.addEventListener("yh:new-booking", onNew);
    return () => window.removeEventListener("yh:new-booking", onNew);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live Duplicate Phone Check on New Booking (Tab 1):
  // The moment a 10-digit mobile number is entered, check existing active bookings.
  useEffect(() => {
    if (!newDraft) return;
    const cleanPhone = (newDraft.phone || "").replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      if (dupModal) setDupModal(null);
      return;
    }
    if (confirmedDupPhoneRef.current === cleanPhone) return;
    const dup = checkBookingDuplicates({ phone: cleanPhone }, customers);
    if (dup.phoneMatches.length > 0) {
      setDupModal({ phone: cleanPhone, matches: dup.phoneMatches });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newDraft?.phone, customers]);

  function finalizeNewDraft(draft: BookingRecord, dupConfirmedMatches?: DuplicateCheckResult["phoneMatches"]) {
    if (creatingRef.current) return;
    creatingRef.current = true;
    const cleanName = (draft.name || "").trim();
    const cleanPhone = (draft.phone || "").replace(/\D/g, "");
    const realBookingNo = generateBookingNo(
      customers.length + 1,
      draft.bookingDate || todayDDMMYYYY(),
      draft.lastName || cleanName
    );
    const auditEntries: BookingAuditEntry[] = dupConfirmedMatches?.length
      ? [
          {
            id: `aud-${Date.now()}-dup-ph`,
            at: new Date().toISOString(),
            user: draft.salesExec || role || "Staff",
            source: "BS Desk",
            action: "Duplicate Phone Confirmed",
            detail: `Confirmed different booking from existing: ${dupConfirmedMatches
              .map((m) => `${m.bookingNo} (${m.model}${m.variant ? " " + m.variant : ""})`)
              .join(", ")}`,
          },
        ]
      : [];
    const realRecord: BookingRecord = {
      ...draft,
      id: Date.now(),
      bookingNo: realBookingNo,
      name: cleanName.toUpperCase(),
      phone: cleanPhone,
      auditLog: [...(draft.auditLog || []), ...auditEntries],
      stageHistory: `Created ${draft.bookingDate || todayDDMMYYYY()} (Tab 1 auto-saved)`,
    };
    addBooking(realRecord);
    lastOpenedBookingRef.current = realBookingNo;
    setNewDraft(null);
    try {
      window.localStorage.setItem("yh_last_booking_no", realBookingNo);
      window.history.replaceState(null, "", `/cockpit?booking=${encodeURIComponent(realBookingNo)}`);
    } catch {
      // ignore
    }
    showToast(`✅ Booking ${realBookingNo} created! Continue filling the red highlighted fields.`);
    creatingRef.current = false;
  }

  // Option B Auto-Save: as soon as Name + 10-digit Mobile are entered on Tab 1
  // (and NOT blocked by an unconfirmed duplicate phone), create the real booking.
  useEffect(() => {
    if (!newDraft || creatingRef.current) return;
    const cleanName = (newDraft.name || "").trim();
    const cleanPhone = (newDraft.phone || "").replace(/\D/g, "");
    if (!cleanName || cleanPhone.length !== 10) return;

    const dup = checkBookingDuplicates({ phone: cleanPhone }, customers);
    if (dup.phoneMatches.length > 0 && confirmedDupPhoneRef.current !== cleanPhone) {
      setDupModal({ phone: cleanPhone, matches: dup.phoneMatches });
      return;
    }

    const timer = setTimeout(() => {
      finalizeNewDraft(newDraft, dup.phoneMatches.length > 0 ? dup.phoneMatches : undefined);
    }, 450);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newDraft?.name, newDraft?.phone]);

  function selectCustomer(idx: number) {
    const chosen = customers[idx];
    if (!chosen) return;
    setNewDraft(null);
    setActiveIdx(idx);
    setHasSelectedCustomer(true);
    lastOpenedBookingRef.current = chosen.bookingNo;
    setCockpitTab("customer");
    setSearchQuery("");
    setAcOpen(false);
    try {
      window.localStorage.setItem("yh_last_booking_no", chosen.bookingNo);
      window.history.pushState(null, "", `/cockpit?booking=${encodeURIComponent(chosen.bookingNo)}`);
    } catch {
      // ignore history errors
    }
  }

  // Back-button support: close overlays first, then step Tabs 2–6 back to Tab 1
  useBackHandler(Boolean(viewerTarget), () => setViewerTarget(null));
  useBackHandler(qrOpen, () => setQrOpen(false));
  useBackHandler(Boolean(dupModal), () => {
    setDupModal(null);
    confirmedDupPhoneRef.current = null;
  });
  useBackHandler(cockpitTab !== "customer" && !viewerTarget && !qrOpen && !dupModal, () => {
    setCockpitTab("customer");
  });

  const active = newDraft ?? customers[activeIdx] ?? customers[0];
  const activeDisplay = hasSelectedCustomer
    ? `${active.name} ${active.middleName} ${active.lastName} — ${active.phone}`
    : "";
  const accessories: AccessoryItem[] = useMemo(() => {
    const existing = active.accessories || [];
    const isBw = (active.businessLine || "").toLowerCase().includes("bigwing");
    const hasStaleRedWingAcc =
      isBw && existing.some((a) => a.id.startsWith("std_guard") || a.id.startsWith("opt_sidestand"));
    const base =
      existing.length > 0 && !hasStaleRedWingAcc
        ? existing
        : buildAccessoriesForBooking(active.model, active.businessLine, accessoryMaster);
    // Ensure Service Charges (₹1,000) is always present in Standard Accessories & checked by default
    const hasSrv = base.some(
      (a) => a.kind === "std" && (a.id === "rw_srv" || a.id === "bw_srv" || a.name.toLowerCase().includes("service charge"))
    );
    if (!hasSrv) {
      return [
        ...base,
        {
          id: isBw ? "bw_srv" : "rw_srv",
          name: "Service Charges (SRV)",
          kind: "std",
          amount: 1000,
          checked: true,
          foc: false,
        },
      ];
    }
    return base;
  }, [active.accessories, active.model, active.businessLine, accessoryMaster]);

  // Auto-fill today's date (DD-MM-YYYY) & logged-in Sales Exec if missing
  const todayStr = todayDDMMYYYY();
  useEffect(() => {
    if (isNewDraft) return;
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
  // Live-sync Phone Assist / WhatsApp KYC uploads into Document Vault & Receipts
  // automatically (every 4s while Cockpit is open and tab is visible, silent so
  // the global red progress bar never flashes).
  useEffect(() => {
    if (!hasSelectedCustomer || isNewDraft) return;
    let inFlight = false;
    async function syncActiveDocs() {
      if (inFlight || document.hidden) return;
      inFlight = true;
      try {
        const res = await fetch(
          `/api/v2/bookings?bookingNo=${encodeURIComponent(active.bookingNo)}&silent=1`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { booking?: BookingRecord; bookings?: BookingRecord[] };
        const latest = data.booking ?? data.bookings?.find((b) => b.bookingNo === active.bookingNo);
        if (!latest) return;
        const docsChanged = JSON.stringify(latest.docs) !== JSON.stringify(active.docs);
        const rcptChanged = JSON.stringify(latest.receipts) !== JSON.stringify(active.receipts);
        if (docsChanged || rcptChanged) {
          const prevUploaded = active.docs.filter((d) => d.uploaded).length;
          const nextUploaded = latest.docs.filter((d) => d.uploaded).length;
          const prevRcpt = active.receipts.filter((r) => r.uploaded).length;
          const nextRcpt = latest.receipts.filter((r) => r.uploaded).length;
          replaceBookingLocal(active.bookingNo, (prev) => ({
            ...prev,
            docs: latest.docs,
            receipts: latest.receipts,
          }));
          if (nextUploaded > prevUploaded || nextRcpt > prevRcpt) {
            setToastMsg("New upload synced from Phone Assist!");
            if (toastTimer.current) clearTimeout(toastTimer.current);
            toastTimer.current = setTimeout(() => setToastMsg(null), 3200);
          }
        }
      } catch {
        // Ignore offline polling errors
      } finally {
        inFlight = false;
      }
    }
    const timer = setInterval(() => void syncActiveDocs(), 12000);
    const onVis = () => {
      if (!document.hidden) void syncActiveDocs();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onVis);
    };
  }, [hasSelectedCustomer, active.bookingNo, active.docs, active.receipts, replaceBookingLocal]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = (target?.tagName || "").toLowerCase();
      const typing = tag === "input" || tag === "textarea" || tag === "select" || !!target?.isContentEditable;
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (!typing && e.key === "/")) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        setAcOpen(true);
        setKbdIdx(0);
      } else if (e.key === "Escape") {
        setAcOpen(false);
        setQrOpen(false);
      } else if (e.altKey && e.key === "1") {
        e.preventDefault();
        setPricingTab("pricing");
      } else if (e.altKey && e.key === "2") {
        e.preventDefault();
        setPricingTab("std");
      } else if (e.altKey && e.key === "3") {
        e.preventDefault();
        setPricingTab("opt");
      } else if (e.altKey && e.key.toLowerCase() === "q") {
        e.preventDefault();
        setQrOpen((v) => !v);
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
    const q = searchQuery.trim().toLowerCase().replace(/^#/, "");
    return customers
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => {
        if (!q || q === activeDisplay.toLowerCase()) return true;
        const full = `${c.name} ${c.middleName} ${c.lastName}`.toLowerCase();
        const ch = (c.chassisNo || "").toLowerCase();
        const ch4 = ch.slice(-4);
        return (
          full.includes(q) ||
          (c.phone || "").includes(q) ||
          (c.bookingNo || "").toLowerCase().includes(q) ||
          ch.includes(q) ||
          ch4.includes(q) ||
          (c.model || "").toLowerCase().includes(q)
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
      if (p.key === "disc") return s - Math.abs(Number(p.val) || 0);
      return s + (Number(p.val) || 0);
    }, 0);
    const p = active.receipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    return { due: d, paid: p, balance: d - p };
  }, [active.pricing, active.receipts, stdAccTotal, optAccTotal]);

  const tabStatus = useMemo(
    () => computeTabCompletion(active, accessories),
    [active, accessories]
  );
  const stageIdx = tabStatus.stageIndex;
  const kycEval = useMemo(() => evaluateSmartKycAndRto(active), [active]);
  const exactModel = useMemo(() => {
    const k = (active.model || "").trim().toLowerCase();
    return (
      Object.values(models).find(
        (m) => m.code.toLowerCase() === k || m.name.toLowerCase() === k
      ) ?? null
    );
  }, [models, active.model]);
  const isModelMapped = Boolean(exactModel);
  const currentModel = useMemo(
    () => exactModel ?? findModelMaster(active.model),
    [exactModel, active.model]
  );

  // Live-sync locked Top 4 Master rows (Ex-Showroom, RTO, Insurance, HP) when Model Master changes
  // for open bookings (before Accounts OK / Tax Paid) so updates like BH RTO appear immediately.
  const isPricingLockedByAccounts = Boolean(active.approvals.accountsOk || active.approvals.taxPaid);
  const masterTop4 = useMemo(() => {
    const isCsd = active.bookingType === "CSD";
    const isBh =
      isCsd ||
      active.bookingType === "BH" ||
      active.passingType === "BH" ||
      active.rtoType === "BH";
    const isCorp = active.bookingType === "Corporate" || active.rtoType === "Company";
    return {
      ex: isCsd && currentModel.csdExShowroom && currentModel.csdExShowroom > 0
        ? currentModel.csdExShowroom
        : currentModel.exShowroom,
      rto: isBh ? currentModel.rtoBh : isCorp ? currentModel.rtoComp : currentModel.rtoInd,
      ins: active.selfInsurance ? 0 : currentModel.insurance,
      hp: isCashBooking(active.financier) ? 0 : currentModel.hypo,
    };
  }, [active.bookingType, active.passingType, active.rtoType, active.financier, active.selfInsurance, currentModel]);

  const masterDriftCount = useMemo(() => {
    return active.pricing.reduce((count, p) => {
      if (p.key === "ex" && p.val !== masterTop4.ex) return count + 1;
      if (p.key === "rto" && p.val !== masterTop4.rto) return count + 1;
      if (p.key === "ins" && p.val !== masterTop4.ins) return count + 1;
      if (p.key === "hp" && p.val !== masterTop4.hp) return count + 1;
      return count;
    }, 0);
  }, [active.pricing, masterTop4]);

  useEffect(() => {
    if (!hasSelectedCustomer || isNewDraft || !isModelMapped || isPricingLockedByAccounts || masterDriftCount === 0) return;
    const nextPricing = active.pricing.map((p) => {
      if (p.key === "ex") return { ...p, val: masterTop4.ex };
      if (p.key === "rto") return { ...p, val: masterTop4.rto };
      if (p.key === "ins") return { ...p, val: masterTop4.ins };
      if (p.key === "hp") return { ...p, val: masterTop4.hp };
      return p;
    });
    updateBooking(activeIdx, (prev) => ({ ...prev, pricing: nextPricing }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSelectedCustomer, isPricingLockedByAccounts, masterDriftCount, active.bookingNo, masterTop4.ex, masterTop4.rto, masterTop4.ins, masterTop4.hp]);

  function patchActive(patch: Partial<BookingRecord>) {
    if (newDraft) {
      setNewDraft((prev) => (prev ? { ...prev, ...patch } : prev));
      return;
    }
    updateBooking(activeIdx, (prev) => ({ ...prev, ...patch }));
  }

  function handleBookingTypeChange(nextType: BookingType) {
    const isCsd = nextType === "CSD";
    const isBh = nextType === "BH";
    const m = currentModel;
    const nextEx = isCsd && m.csdExShowroom && m.csdExShowroom > 0 ? m.csdExShowroom : m.exShowroom;
    const nextRto = isCsd || isBh ? m.rtoBh : nextType === "Corporate" ? m.rtoComp : m.rtoInd;
    const nextPassing: PassingTick = isCsd || isBh ? "BH" : active.passingType ?? "MH-61";

    const nextPricing = active.pricing.map((p) => {
      if (p.key === "ex") return { ...p, val: nextEx };
      if (p.key === "rto") return { ...p, val: nextRto };
      return p;
    });
    const nextDocs = syncDocsForBookingType(nextType, active.docs, active.chassisNo);

    patchActive({
      bookingType: nextType,
      passingType: nextPassing,
      rtoType: isCsd || isBh ? "BH" : nextType === "Corporate" ? "Company" : "Individual",
      rtoCode: isCsd || isBh ? "BH" : active.rtoCode || "MH-61",
      pricing: nextPricing,
      docs: nextDocs,
    });
    showToast(
      isCsd
        ? "Defence (CSD) active: BH ticked & CSD mandatory docs loaded (Service Letter, Canteen Card, Salary Slip, Allotment)."
        : isBh
          ? "BH Passing active: Form 60, Company ID & 3-month Salary Slips marked mandatory."
          : `Booking Type set to ${nextType}. Document Vault updated automatically.`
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
      if (p.key === "hp") return { ...p, val: isCashBooking(active.financier) ? 0 : m.hypo };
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
    const nextPatch = patch.foc === true ? { ...patch, checked: true } : patch;
    const next = accessories.map((a) => (a.id === id ? { ...a, ...nextPatch } : a));
    const newStd = next.filter((a) => a.kind === "std" && a.checked && !a.foc).reduce((s, a) => s + a.amount, 0);
    const newOpt = next.filter((a) => a.kind === "opt" && a.checked && !a.foc).reduce((s, a) => s + a.amount, 0);
    const nextPricing = active.pricing.map((p) => {
      if (p.key === "std") return { ...p, val: newStd };
      if (p.key === "opt") return { ...p, val: newOpt };
      return p;
    });
    patchActive({ accessories: next, pricing: nextPricing });
  }

  function currentActorName(): string {
    try {
      return window.localStorage.getItem("yh_v2_logged_in_user_v1") || role || "Staff";
    } catch {
      return role || "Staff";
    }
  }

  function appendAudit(
    existing: BookingAuditEntry[] | undefined,
    entry: Omit<BookingAuditEntry, "id" | "at" | "user">
  ): BookingAuditEntry[] {
    const next: BookingAuditEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      at: new Date().toISOString(),
      user: currentActorName(),
      ...entry,
    };
    return [next, ...(existing || [])].slice(0, 150);
  }

  // Ensure newly added post-passing slot (Disha Portal Pic) appears on older bookings too
  useEffect(() => {
    if (!hasSelectedCustomer || isNewDraft) return;
    if (active.docs.some((d) => d.key === "disha_pic")) return;
    const ch = (active.chassisNo || "PENDING").trim() || "PENDING";
    const dishaSlot: DocumentItem = {
      key: "disha_pic",
      cat: "tax",
      catLabel: "DISHA",
      name: "Disha Portal Pic",
      prefix: "DISHA_PIC_",
      ext: ".jpg",
      filename: `DISHA_PIC_${ch}.jpg`,
      uploaded: false,
      sizeKB: 170,
      lowQuality: false,
    };
    const hsrpIdx = active.docs.findIndex((d) => d.key === "hsrp");
    const nextDocs = [...active.docs];
    if (hsrpIdx >= 0) nextDocs.splice(hsrpIdx, 0, dishaSlot);
    else nextDocs.push(dishaSlot);
    updateBooking(activeIdx, (prev) => ({ ...prev, docs: nextDocs }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSelectedCustomer, active.bookingNo, active.docs.length]);

  function handleUpdateDoc(docKey: string, patch: Partial<DocumentItem>) {
    const target = active.docs.find((d) => d.key === docKey);
    const nextDocs = active.docs.map((d) => (d.key === docKey ? { ...d, ...patch } : d));
    const action = patch.lowQuality
      ? "Doc AI Flagged"
      : patch.uploaded === false
        ? "Doc Deleted"
        : patch.uploaded === true
          ? "Doc Uploaded"
          : "Doc Updated";
    const detail = target
      ? `${target.name}${patch.filename ? ` · ${patch.filename}` : ""}${patch.sizeKB ? ` (${patch.sizeKB} KB)` : ""}${patch.aiNote ? ` · ${patch.aiNote}` : ""}`
      : docKey;

    const approvalPatch: Partial<ApprovalsState> = {};
    if (docKey === "disha_pic" && patch.uploaded === true && !active.approvals.hsrpOrdered) {
      approvalPatch.hsrpOrdered = true;
    }
    if (docKey === "hsrp" && patch.uploaded === true) {
      approvalPatch.hsrpOrdered = true;
      if (!active.approvals.hsrpRecdDate) {
        approvalPatch.hsrpRecdDate = new Date().toISOString().slice(0, 10);
      }
    }
    const hasApprovalAuto = Object.keys(approvalPatch).length > 0;
    patchActive({
      docs: nextDocs,
      ...(hasApprovalAuto ? { approvals: { ...active.approvals, ...approvalPatch } } : {}),
      auditLog: appendAudit(active.auditLog, {
        source: patch.lowQuality ? "AI Check" : "BS Desk",
        action,
        detail: hasApprovalAuto
          ? `${detail}${docKey === "disha_pic" ? " · Auto-marked HSRP Ordered" : " · Auto-filled HSRP Recd date"}`
          : detail,
      }),
    });
    if (docKey === "disha_pic" && patch.uploaded === true) {
      showToast("Disha Portal Pic uploaded — HSRP Ordered ticked automatically.");
    } else if (docKey === "hsrp" && patch.uploaded === true) {
      showToast("HSRP Pic uploaded — HSRP Received date filled automatically.");
    }
  }

  function handleUpdateApprovals(patch: Partial<ApprovalsState>, msg: string) {
    const keys = Object.keys(patch) as Array<keyof ApprovalsState>;
    const stageKeys = ["passingOk", "accountsOk", "parivahanSubmittedAt", "pdiCompletedAt", "deliveredAt", "sentBackAt"];
    const nextPatch: Partial<ApprovalsState> = keys.some((k) => stageKeys.includes(String(k)))
      ? { ...patch, stageEnteredAt: new Date().toISOString() }
      : patch;
    const firstKey = keys[0];
    const fromVal = firstKey ? String(active.approvals[firstKey] ?? "") : undefined;
    const toVal = firstKey ? String(patch[firstKey] ?? "") : undefined;
    patchActive({
      approvals: { ...active.approvals, ...nextPatch },
      auditLog: appendAudit(active.auditLog, {
        source: "BS Desk",
        action: msg.length > 36 ? msg.slice(0, 36) : msg,
        detail: msg,
        from: fromVal === "true" ? "Yes" : fromVal === "false" ? "Pending" : fromVal || undefined,
        to: toVal === "true" ? "Approved" : toVal === "false" ? "Pending" : toVal || undefined,
      }),
    });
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
    const next: ReceiptItem = {
      receiptNo: "",
      label: `Recp ${active.receipts.length + 1}`,
      date: todayDDMMYYYY(),
      mode: "UPI",
      amount: 0,
      uploaded: false,
    };
    patchActive({ receipts: [...active.receipts, next] });
    showToast("New receipt row added.");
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

  function handleViewDocItem(doc: DocumentItem) {
    setViewerTarget({
      title: doc.name,
      filename: doc.filename,
      uploaded: doc.uploaded,
      sizeKB: doc.sizeKB,
      lowQuality: doc.lowQuality,
      subtitle: doc.ocrMismatch || doc.aiNote || doc.catLabel,
      dataUrl: doc.dataUrl,
      storagePath: doc.storagePath,
      docKey: doc.key,
    });
  }

  function handleUploadDocFile(doc: DocumentItem, file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      handleUpdateDoc(doc.key, {
        uploaded: true,
        sizeKB: Math.max(1, Math.round(file.size / 1024)),
        dataUrl: String(reader.result || ""),
        lowQuality: false,
      });
      if (doc.key === "disha_pic" && !active.approvals.hsrpOrdered) {
        handleUpdateApprovals({ hsrpOrdered: true }, "Disha Portal Pic uploaded — HSRP marked Ordered.");
      } else if (doc.key === "hsrp" && !active.approvals.hsrpRecdDate) {
        handleUpdateApprovals(
          { hsrpRecdDate: new Date().toISOString().slice(0, 10), hsrpOrdered: true },
          "HSRP Pic uploaded — Recd Date auto-filled."
        );
      } else {
        showToast(`${doc.name} uploaded.`);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleDownloadDocFile(doc: DocumentItem) {
    if (!doc.uploaded) {
      showToast(`${doc.name} is not uploaded yet.`);
      return;
    }
    if (doc.dataUrl) {
      const a = document.createElement("a");
      a.href = doc.dataUrl;
      a.download = doc.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(`Downloaded ${doc.filename}`);
      return;
    }
    showToast(`Downloading ${doc.filename}…`);
    try {
      const res = await fetch("/api/v2/documents/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storagePath: doc.storagePath,
          bookingNo: active.bookingNo,
          filename: doc.filename,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; url?: string; signedUrl?: string; error?: string };
      const fileUrl = data.url || data.signedUrl;
      if (!res.ok || !fileUrl) {
        showToast(data.error || `Could not download ${doc.filename}.`);
        return;
      }
      const blobRes = await fetch(fileUrl);
      if (!blobRes.ok) {
        window.open(fileUrl, "_blank", "noopener");
        return;
      }
      const blob = await blobRes.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = doc.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      showToast(`Downloaded ${doc.filename}`);
    } catch {
      showToast(`Download failed for ${doc.filename}. Please try again.`);
    }
  }

  function handleDeleteDocItem(doc: DocumentItem) {
    handleUpdateDoc(doc.key, {
      uploaded: false,
      sizeKB: 0,
      dataUrl: undefined,
      storagePath: undefined,
      lowQuality: false,
    });
    showToast(`${doc.name} removed.`);
  }

  const navLinks = [
    { href: "/home", label: "Home" },
    { href: "/", label: "Cockpit" },
    { href: "/queue", label: "Work Queue" },
    { href: "/bookings", label: "Bookings" },
    { href: "/reports", label: "Reports" },
    { href: "/admin", label: "Admin" },
  ];

  return (
    <div className="yh-shell">
      <V2Rail />
      <div className="yh-main">
        {/* SLIM WHITE TOPBAR (MATCHES APPROVED MOCK) */}
        <header className="yh-topbar">
          <h1 className="yh-page-title">
            {hasSelectedCustomer ? `${active.name} ${active.lastName}`.trim() : "Booking Cockpit"}
          </h1>

          <div className="yh-tb-right">
            <div className="yh-search-wrap" ref={searchWrapRef}>
              <div className="yh-search-box" onClick={() => searchRef.current?.focus()}>
                <input
                  ref={searchRef}
                  value={searchQuery}
                  placeholder="Search name, phone or #chassis…"
                  aria-expanded={acOpen}
                  aria-autocomplete="list"
                  onFocus={() => {
                    setAcOpen(true);
                    setKbdIdx(0);
                  }}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setAcOpen(true);
                    setKbdIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (!acOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                      setAcOpen(true);
                      setKbdIdx(0);
                      return;
                    }
                    if (!acOpen || matches.length === 0) return;
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setKbdIdx((prev) => (prev + 1) % matches.length);
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setKbdIdx((prev) => (prev - 1 + matches.length) % matches.length);
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      const chosen = matches[kbdIdx] ?? matches[0];
                      if (chosen) {
                        selectCustomer(chosen.idx);
                      }
                    } else if (e.key === "Escape") {
                      setAcOpen(false);
                    }
                  }}
                />
                <span className="yh-kbd">Ctrl + K</span>
              </div>

              {acOpen && (
                <div
                  role="listbox"
                  style={{
                    position: "absolute",
                    top: 40,
                    left: 0,
                    right: 0,
                    background: "#fff",
                    border: "1px solid #e5e7eb",
                    borderRadius: 12,
                    boxShadow: "0 14px 32px rgba(15,23,42,0.14)",
                    zIndex: 60,
                    maxHeight: 260,
                    overflowY: "auto",
                  }}
                >
                  {matches.map(({ c, idx }, mIdx) => {
                    const isKbd = mIdx === kbdIdx;
                    return (
                      <button
                        key={c.bookingNo}
                        type="button"
                        role="option"
                        aria-selected={isKbd}
                        onMouseEnter={() => setKbdIdx(mIdx)}
                        onClick={() => selectCustomer(idx)}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          padding: "9px 12px",
                          border: "none",
                          borderBottom: "1px solid #f1f5f9",
                          background: isKbd ? "#fde8ec" : idx === activeIdx ? "#fdf2f4" : "#fff",
                          cursor: "pointer",
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "calc(12.5px * var(--yh-scale))",
                          color: "#111827",
                          fontFamily: "var(--yh-font)",
                        }}
                      >
                        <span>
                          <strong>
                            {c.name} {c.lastName}
                          </strong>{" "}
                          · {c.phone}
                        </span>
                        <span style={{ color: "#64748b", fontSize: "calc(11.5px * var(--yh-scale))" }}>{c.bookingNo}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <LocationFilterDropdown />

            <button type="button" className="yh-btn-new" onClick={startNewBooking}>
              + New booking
            </button>

            <FontScaleToggle />

            <Link href="/profile" className="yh-avatar" title="Profile">
              {role.slice(0, 2).toUpperCase()}
            </Link>
          </div>
        </header>

        <div className="m6-shell" style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>

      {/* WORKSPACE: ALWAYS SHOW ACTIVE BOOKING (LAST OPENED OR FIRST) */}
      <main
        className={`m6-workspace-ext${cockpitTab !== "cockpit" ? " d5-fullwidth" : ""}`}
      >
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

          <div className="d5-tabs-strip" role="tablist" aria-label="Booking tabs">
            {([
              { id: "customer", label: "1. Customer Details", done: tabStatus.customerDone },
              { id: "model", label: "2. Model Details", done: tabStatus.modelDone },
              { id: "receipts", label: "3. Receipts", done: tabStatus.receiptsDone },
              { id: "vault", label: "4. Doc Vault", done: tabStatus.vaultDone },
              { id: "pdi", label: "5. PDI", done: tabStatus.pdiDone },
              { id: "hsrp", label: "6. HSRP", done: tabStatus.hsrpDone },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={cockpitTab === t.id}
                className={`d5-tab-btn${cockpitTab === t.id ? " active" : t.done ? " done" : ""}`}
                onClick={() => setCockpitTab(t.id)}
              >
                {t.label}
                {t.done ? " ✓" : ""}
              </button>
            ))}

            <div className="d5-view-btns" aria-label="Overview and Audit Log">
              <button
                type="button"
                role="tab"
                aria-selected={cockpitTab === "cockpit"}
                className={`d5-util-btn${cockpitTab === "cockpit" ? " active" : ""}`}
                onClick={() => setCockpitTab("cockpit")}
              >
                Cockpit
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={cockpitTab === "log"}
                className={`d5-util-btn${cockpitTab === "log" ? " active" : ""}`}
                onClick={() => setCockpitTab("log")}
              >
                Log ({active.auditLog?.length || 1})
              </button>
            </div>
          </div>

          {cockpitTab === "customer" ? (
            <CustomerDetailsTab
              booking={active}
              showFullPhone={showFullPhone}
              isNewBooking={isNewDraft}
              onTogglePhone={() => setShowFullPhone((v) => !v)}
              onPatch={patchActive}
              onBookingTypeChange={handleBookingTypeChange}
              onPassingChange={handlePassingChange}
            />
          ) : cockpitTab === "model" ? (
            <ModelDetailsTab
              booking={active}
              allBookings={customers}
              models={models}
              financierOptions={financierOptions}
              currentModel={currentModel}
              isModelMapped={isModelMapped}
              accessories={accessories}
              stdAccTotal={stdAccTotal}
              optAccTotal={optAccTotal}
              totalDue={due}
              onModelChange={handleModelChange}
              onPatch={patchActive}
              onToggleSelfInsurance={(checked) => {
                const nextPricing = active.pricing.map((p) =>
                  p.key === "ins" ? { ...p, val: checked ? 0 : currentModel.insurance } : p
                );
                patchActive({ selfInsurance: checked, pricing: nextPricing });
                showToast(checked ? "Self Insurance ticked — Insurance set to ₹0." : "Insurance restored from Model Master.");
              }}
              onPricingValChange={(key, val) => {
                const hasKey = active.pricing.some((p) => p.key === key);
                const nextPricing = hasKey
                  ? active.pricing.map((p) => (p.key === key ? { ...p, val } : p))
                  : [...active.pricing, { key, label: key.toUpperCase(), val }];
                patchActive({ pricing: nextPricing });
              }}
              onUpdateAccessories={(next) => patchActive({ accessories: next })}
              onToast={showToast}
            />
          ) : cockpitTab === "receipts" ? (
            <ReceiptsTab
              booking={active}
              role={role}
              due={due}
              paid={paid}
              balance={balance}
              onAddReceipt={handleAddReceipt}
              onReceiptChange={handleReceiptChange}
              onDeleteReceipt={handleDeleteReceipt}
              onViewReceipt={(r, idx) =>
                setViewerTarget({
                  title: `Receipt ${r.receiptNo ?? r.label}`,
                  filename: `RECEIPT_${r.receiptNo ?? idx + 1}.pdf`,
                  uploaded: r.uploaded,
                  sizeKB: r.sizeKB ?? 120,
                  subtitle: `${r.date} · ${r.mode} · ${fmtINR(r.amount)}`,
                  storagePath: r.storagePath,
                  dataUrl: r.dataUrl,
                })
              }
              onUpdateApprovals={handleUpdateApprovals}
              onToast={showToast}
            />
          ) : cockpitTab === "vault" ? (
            <DocVaultTab
              booking={active}
              role={role}
              onViewDoc={handleViewDocItem}
              onUploadDocFile={handleUploadDocFile}
              onDownloadDoc={handleDownloadDocFile}
              onDeleteDoc={handleDeleteDocItem}
              onOpenQr={() => setQrOpen(true)}
              onUpdateApprovals={handleUpdateApprovals}
              onToast={showToast}
            />
          ) : cockpitTab === "pdi" ? (
            <PdiTab
              booking={active}
              role={role}
              accessories={accessories}
              stdAccTotal={stdAccTotal}
              optAccTotal={optAccTotal}
              onViewDoc={handleViewDocItem}
              onUploadDocFile={handleUploadDocFile}
              onDownloadDoc={handleDownloadDocFile}
              onDeleteDoc={handleDeleteDocItem}
              onUpdateApprovals={handleUpdateApprovals}
              onToast={showToast}
            />
          ) : cockpitTab === "hsrp" ? (
            <HsrpTab
              booking={active}
              role={role}
              onPatch={patchActive}
              onUpdateApprovals={handleUpdateApprovals}
              onViewDoc={handleViewDocItem}
              onUploadDocFile={handleUploadDocFile}
              onDownloadDoc={handleDownloadDocFile}
              onDeleteDoc={handleDeleteDocItem}
              onToast={showToast}
            />
          ) : cockpitTab === "log" ? (
            <BookingAuditLogTab booking={active} />
          ) : (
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
                    fontSize: "calc(11px * var(--yh-scale))",
                    fontWeight: 600,
                    background: "#f8fafc",
                  }}
                >
                  <option value="Normal">Normal Booking</option>
                  <option value="CSD">Defence (CSD)</option>
                  <option value="Corporate">Corporate</option>
                  <option value="BH">BH Passing</option>
                </select>
                <span className="m6-pill-tag">{active.bookingNo}</span>
              </div>
            </div>
            <div className="m6-info-grid">
              <div className="m6-ifld m6-s2">
                <label>First Name</label>
                <input
                  value={active.name}
                  placeholder="Required"
                  style={!active.name?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ name: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Middle Name</label>
                <input value={active.middleName} onChange={(e) => patchActive({ middleName: e.target.value.toUpperCase() })} />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Last Name</label>
                <input
                  value={active.lastName}
                  placeholder="Required"
                  style={!active.lastName?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ lastName: e.target.value.toUpperCase() })}
                />
              </div>

              <div className="m6-ifld m6-s2">
                <label>Date</label>
                <input
                  value={formatDateDDMMYYYY(active.bookingDate) || todayStr}
                  placeholder="DD-MM-YYYY"
                  onChange={(e) => patchActive({ bookingDate: e.target.value })}
                />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Mobile No.</label>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <input
                    value={
                      showFullPhone || !active.phone?.trim()
                        ? active.phone
                        : active.phone.replace(/\D/g, "").length >= 4
                          ? `${"•".repeat(Math.max(4, active.phone.replace(/\D/g, "").length - 4))}${active.phone.replace(/\D/g, "").slice(-4)}`
                          : "••••"
                    }
                    readOnly={!showFullPhone && Boolean(active.phone?.trim())}
                    placeholder="Missing"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      ...(!active.phone?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : {}),
                    }}
                    onChange={(e) => {
                      if (!showFullPhone && active.phone?.trim()) return;
                      patchActive({ phone: e.target.value });
                    }}
                  />
                  <button
                    type="button"
                    title={showFullPhone ? "Hide full phone number" : "Show full phone number"}
                    aria-label={showFullPhone ? "Hide full phone number" : "Show full phone number"}
                    onClick={() => {
                      const next = !showFullPhone;
                      setShowFullPhone(next);
                      if (next && active.phone?.trim()) {
                        patchActive({
                          auditLog: appendAudit(active.auditLog, {
                            source: "BS Desk",
                            action: "Phone Number Viewed",
                            detail: `Revealed full mobile number on ${active.bookingNo}`,
                          }),
                        });
                      }
                    }}
                    style={{
                      width: 24,
                      height: 24,
                      flexShrink: 0,
                      borderRadius: 6,
                      border: "1px solid #cbd5e1",
                      background: showFullPhone ? "#dcfce7" : "#f8fafc",
                      color: showFullPhone ? "#166534" : "#475569",
                      display: "grid",
                      placeItems: "center",
                      padding: 0,
                      cursor: "pointer",
                    }}
                  >
                    <IconView />
                  </button>
                </div>
              </div>
              <div className="m6-ifld m6-s2">
                <label>PAN No.</label>
                <input
                  value={active.pan}
                  placeholder="Missing"
                  style={!active.pan?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ pan: e.target.value.toUpperCase() })}
                />
              </div>

              <div className="m6-ifld" style={{ gridColumn: "1 / -1" }}>
                <label>Address</label>
                <input
                  value={active.address}
                  placeholder="Missing — add full address"
                  style={!active.address?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ address: e.target.value })}
                />
              </div>

              <div className="m6-ifld m6-s2">
                <label>PIN Code</label>
                <input
                  value={active.pinCode}
                  placeholder="Missing"
                  style={!active.pinCode?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ pinCode: e.target.value })}
                />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Sales Exec</label>
                <input
                  value={active.salesExec}
                  placeholder="Missing"
                  style={!active.salesExec?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ salesExec: e.target.value })}
                />
              </div>
              <div className="m6-ifld m6-s2">
                <label>Wait (Approx)</label>
                <input
                  value={active.waitingPeriod ?? "7 days"}
                  onChange={(e) => patchActive({ waitingPeriod: e.target.value })}
                  placeholder="e.g. 7 days"
                />
                {active.tentativeDeliveryDate && (
                  <div style={{ fontSize: "calc(10px * var(--yh-scale))", fontWeight: 600, color: active.waitingPeriodConfirmed ? "#166534" : "#92400e", marginTop: 2 }}>
                    Est: {active.tentativeDeliveryDate}{active.waitingPeriodConfirmed ? " · ✓ Informed" : ""}
                  </div>
                )}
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

            <div
              className="m6-pricing-tabs"
              role="tablist"
              onKeyDown={(e) => {
                const order: Array<"pricing" | "std" | "opt"> = ["pricing", "std", "opt"];
                const cur = order.indexOf(pricingTab);
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  setPricingTab(order[(cur + 1) % 3]);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  setPricingTab(order[(cur + 2) % 3]);
                }
              }}
            >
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
              {isPricingLockedByAccounts && masterDriftCount > 0 && (
                <button
                  type="button"
                  title="Model Master pricing changed after Accounts OK. Click to pull latest Ex-Showroom / RTO / Insurance / HP."
                  onClick={() => {
                    const nextPricing = active.pricing.map((p) => {
                      if (p.key === "ex") return { ...p, val: masterTop4.ex };
                      if (p.key === "rto") return { ...p, val: masterTop4.rto };
                      if (p.key === "ins") return { ...p, val: masterTop4.ins };
                      if (p.key === "hp") return { ...p, val: masterTop4.hp };
                      return p;
                    });
                    patchActive({
                      pricing: nextPricing,
                      auditLog: [
                        ...(active.auditLog || []),
                        {
                          id: `aud-${Date.now()}-sync`,
                          at: new Date().toISOString(),
                          user: role,
                          source: "BS Desk",
                          action: "Master Price Synced",
                          detail: `Synced ${masterDriftCount} field(s) from Model Master (${currentModel.code})`,
                        },
                      ],
                    });
                    showToast(`Synced ${masterDriftCount} price head(s) from Model Master (${currentModel.code}).`);
                  }}
                  style={{
                    marginLeft: "auto",
                    border: "1px solid #d97706",
                    background: "#fffbeb",
                    color: "#92400e",
                    borderRadius: 99,
                    padding: "2px 9px",
                    fontSize: "calc(10.5px * var(--yh-scale))",
                    fontWeight: 700,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  ↻ Sync Master ({masterDriftCount})
                </button>
              )}
            </div>

            <div className="m6-scroll-body">
              {pricingTab === "pricing" &&
                active.pricing
                  .filter((p) => p.key !== "disc")
                  .map((p, idx) => {
                    const isLockedTop4 = idx < 4;
                    const val =
                      p.key === "std"
                        ? stdAccTotal
                        : p.key === "opt"
                          ? optAccTotal
                          : p.key === "hp" && isCashBooking(active.financier)
                            ? 0
                            : p.key === "ins" && active.selfInsurance
                              ? 0
                              : p.val;
                    return (
                      <div key={p.key} className="m6-prow">
                        <span className="num">{idx + 1}</span>
                        <span>{p.label}</span>
                        {p.key === "ins" ? (
                          <label
                            title="Tick if customer opted for Self Insurance (sets Insurance to ₹0)"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 3,
                              fontSize: "calc(9.5px * var(--yh-scale))",
                              fontWeight: 700,
                              color: active.selfInsurance ? "#166534" : "#475569",
                              background: active.selfInsurance ? "#dcfce7" : "#f1f5f9",
                              border: `1px solid ${active.selfInsurance ? "#86efac" : "#cbd5e1"}`,
                              borderRadius: 99,
                              padding: "0 5px",
                              height: 16,
                              lineHeight: 1,
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(active.selfInsurance)}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                const nextIns = checked ? 0 : currentModel.insurance;
                                const nextPricing = active.pricing.map((item) =>
                                  item.key === "ins" ? { ...item, val: nextIns } : item
                                );
                                patchActive({
                                  selfInsurance: checked,
                                  pricing: nextPricing,
                                  auditLog: [
                                    ...(active.auditLog || []),
                                    {
                                      id: `aud-${Date.now()}-ins`,
                                      at: new Date().toISOString(),
                                      user: role,
                                      source: "BS Desk",
                                      action: checked ? "Self Insurance Enabled" : "Self Insurance Removed",
                                      detail: checked
                                        ? "Insurance set to ₹0 (Customer Self Insurance)"
                                        : `Restored Master Insurance ₹${currentModel.insurance.toLocaleString("en-IN")}`,
                                    },
                                  ],
                                });
                                showToast(
                                  checked
                                    ? "Self Insurance ticked — Insurance set to ₹0."
                                    : `Dealer Insurance restored (₹${currentModel.insurance.toLocaleString("en-IN")}).`
                                );
                              }}
                              style={{ width: 9, height: 9, margin: 0, accentColor: "#16a34a" }}
                            />
                            Self
                          </label>
                        ) : isLockedTop4 ? (
                          <span className="src-tag">
                            {p.key === "hp" && isCashBooking(active.financier) ? "Cash ₹0" : "🔒 Master"}
                          </span>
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
                          tabIndex={isLockedTop4 ? -1 : undefined}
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

              {pricingTab === "pricing" && (() => {
                const discItem = active.pricing.find((p) => p.key === "disc");
                const discVal = Math.abs(Number(discItem?.val) || 0);
                return (
                  <div className="m6-prow" style={{ background: "#fef2f2", borderTop: "1px dashed #fca5a5" }}>
                    <span className="num" style={{ color: "#b91c1c" }}>−</span>
                    <span style={{ color: "#991b1b", fontWeight: 700 }}>Discount (Overall)</span>
                    <span className="src-tag" style={{ color: "#b91c1c", background: "#fee2e2" }}>Less</span>
                    <input
                      type="number"
                      min={0}
                      value={discVal}
                      style={{ color: "#b91c1c", fontWeight: 700 }}
                      onChange={(e) => {
                        const nextVal = Math.max(0, Number(e.target.value) || 0);
                        const exists = active.pricing.some((item) => item.key === "disc");
                        const nextPricing = exists
                          ? active.pricing.map((item) =>
                              item.key === "disc" ? { ...item, val: nextVal } : item
                            )
                          : [...active.pricing, { key: "disc", label: "Discount (Overall)", val: nextVal }];
                        patchActive({ pricing: nextPricing });
                      }}
                    />
                  </div>
                );
              })()}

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
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Link
                  href={`/admin?model=${encodeURIComponent(currentModel.code || active.model || "")}`}
                  className="d5-mm-link"
                  style={{ height: 22, padding: "0 8px", fontSize: "calc(10.5px * var(--yh-scale))" }}
                  title={`Edit ${currentModel.name} in Model Master`}
                >
                  ↗ Model Master
                </Link>
                <span className="m6-pill-tag m6-pill-green">✓ Allotted · {currentModel.segment}</span>
              </div>
            </div>
            <div className="m6-info-grid">
              <div className="m6-ifld m6-s3">
                <label>Model</label>
                <select
                  value={isModelMapped ? exactModel!.code : active.model}
                  style={!isModelMapped ? { border: "1.5px solid #f59e0b", background: "#fffbeb" } : undefined}
                  title={!isModelMapped ? `Saved model "${active.model}" is not mapped to Model Master yet — pick exact model to remap.` : undefined}
                  onChange={(e) => handleModelChange(e.target.value)}
                >
                  {!isModelMapped && (
                    <option value={active.model}>
                      {active.model} (Legacy — Remap Model)
                    </option>
                  )}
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

              <div className="m6-ifld m6-s3">
                <label>Colour</label>
                <select
                  value={active.color}
                  style={!active.color?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ color: e.target.value })}
                >
                  {currentModel.colors.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
              <div className="m6-ifld m6-s3">
                <label>Branch / Regn.</label>
                <input
                  value={active.branch}
                  placeholder="Missing"
                  style={!active.branch?.trim() ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ branch: e.target.value })}
                />
              </div>

              <div className="m6-ifld m6-s2">
                <label>Engine No.</label>
                <input
                  value={active.engineNo}
                  placeholder="Missing"
                  style={!isRealVehicleId(active.engineNo) ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ engineNo: e.target.value.toUpperCase() })}
                  onBlur={() => {
                    const dup = checkBookingDuplicates(
                      { bookingNo: active.bookingNo, engineNo: active.engineNo },
                      customers
                    );
                    if (dup.engineConflict) {
                      showToast(`🚫 Duplicate Engine No.! Already on ${dup.engineConflict.bookingNo} (${dup.engineConflict.name}).`);
                    }
                  }}
                />
                {(() => {
                  const dup = checkBookingDuplicates(
                    { bookingNo: active.bookingNo, engineNo: active.engineNo },
                    customers
                  );
                  return dup.engineConflict ? (
                    <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 700, color: "#b91c1c" }}>
                      Duplicate: {dup.engineConflict.bookingNo}
                    </span>
                  ) : null;
                })()}
              </div>
              <div className="m6-ifld m6-s2">
                <label>Chassis No.</label>
                <input
                  value={active.chassisNo}
                  placeholder="Missing"
                  style={!isRealVehicleId(active.chassisNo) ? { border: "1.5px solid #dc2626", background: "#fef2f2" } : undefined}
                  onChange={(e) => patchActive({ chassisNo: e.target.value.toUpperCase() })}
                  onBlur={() => {
                    const dup = checkBookingDuplicates(
                      { bookingNo: active.bookingNo, chassisNo: active.chassisNo },
                      customers
                    );
                    if (dup.chassisConflict) {
                      showToast(`🚫 Duplicate Chassis No.! Already on ${dup.chassisConflict.bookingNo} (${dup.chassisConflict.name}).`);
                    }
                  }}
                />
                {(() => {
                  const dup = checkBookingDuplicates(
                    { bookingNo: active.bookingNo, chassisNo: active.chassisNo },
                    customers
                  );
                  return dup.chassisConflict ? (
                    <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 700, color: "#b91c1c" }}>
                      Duplicate: {dup.chassisConflict.bookingNo}
                    </span>
                  ) : null;
                })()}
              </div>
              <div className="m6-ifld m6-s2">
                <label>Passing</label>
                <select
                  value={(active.passingType as string) === "MH-12" ? "MH-61" : (active.passingType ?? "MH-61")}
                  onChange={(e) => handlePassingChange(e.target.value as PassingTick)}
                  style={{ color: "#c80025", fontWeight: 700 }}
                >
                  <option value="MH-61">MH-61</option>
                  <option value="BH">BH</option>
                  <option value="MH-14">MH-14</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="m6-hp-footer-row" style={{ flexWrap: "nowrap" }}>
                <span style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#334155", fontWeight: 700, whiteSpace: "nowrap" }}>HP with</span>
                <select
                  className="m6-hp-inp"
                  style={{ flex: 1, minWidth: 0 }}
                  value={isCashBooking(active.financier) ? "" : active.financier}
                  onChange={(e) => {
                    const nextFin = e.target.value;
                    const cash = isCashBooking(nextFin);
                    const nextHp = cash ? 0 : currentModel.hypo;
                    const nextPricing = active.pricing.map((p) =>
                      p.key === "hp" ? { ...p, val: nextHp } : p
                    );
                    patchActive({
                      financier: cash ? "CASH" : nextFin,
                      mode: cash ? "CASH" : `CASH / FIN - ${nextFin}`,
                      hypothecation: cash ? "No" : `Yes (${nextFin})`,
                      pricing: nextPricing,
                    });
                    showToast(
                      cash
                        ? "Switched to Cash — HP ₹500 removed automatically."
                        : `Finance set to ${nextFin} — HP ₹${nextHp} applied.`
                    );
                  }}
                >
                  <option value="">— Cash / Self —</option>
                  {financierOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  {active.financier && !financierOptions.some((n) => n.toLowerCase() === active.financier.toLowerCase()) && (
                    <option value={active.financier}>{active.financier}</option>
                  )}
                </select>
                {active.passingType === "Other" && (
                  <input
                    style={{ width: 68, height: 26, border: "1px solid #cbd5e1", borderRadius: 6, padding: "0 6px", fontSize: "calc(11.5px * var(--yh-scale))", color: "#c80025", fontWeight: 600 }}
                    value={active.passingOther ?? ""}
                    placeholder="RTO"
                    onChange={(e) => patchActive({ passingOther: e.target.value.toUpperCase(), rtoCode: e.target.value.toUpperCase() })}
                  />
                )}
              </div>
            </div>
          </section>

          {/* RECEIPTS LEDGER (UNLIMITED SCROLLABLE) */}
          <section className="m6-card" style={{ flex: "0 1 auto", maxHeight: "32%" }}>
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
                e.target.value = "";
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
                          value={r.receiptNo ?? ""}
                          placeholder="e.g. R1"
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
                            className={`m6-ico-btn ${r.uploaded ? "rcpt-green" : "rcpt-red"}`}
                            title={r.uploaded ? "View uploaded receipt" : "Receipt not uploaded yet"}
                            onClick={() =>
                              setViewerTarget({
                                title: `Receipt ${r.receiptNo ?? r.label}`,
                                filename: `RECEIPT_${r.receiptNo ?? idx + 1}.pdf`,
                                uploaded: r.uploaded,
                                sizeKB: r.sizeKB ?? 120,
                                subtitle: `${r.date} · ${r.mode} · ${fmtINR(r.amount)}`,
                                storagePath: r.storagePath,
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

            <div className="m6-rcpt-ft" style={{ display: "flex", gap: 8 }}>
              <span
                style={{
                  flex: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 26,
                  borderRadius: 99,
                  fontWeight: 600,
                  fontSize: "calc(12px * var(--yh-scale))",
                  background: balance > paid ? "#dcfce7" : "#166534",
                  color: balance > paid ? "#166534" : "#ffffff",
                  border: `1px solid ${balance > paid ? "#86efac" : "#14532d"}`,
                }}
              >
                Paid: {fmtINR(paid)}
              </span>
              <span
                style={{
                  flex: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 26,
                  borderRadius: 99,
                  fontWeight: 600,
                  fontSize: "calc(12px * var(--yh-scale))",
                  background: balance > paid ? "#b91c1c" : "#fee2e2",
                  color: balance > paid ? "#ffffff" : "#991b1b",
                  border: `1px solid ${balance > paid ? "#991b1b" : "#fca5a5"}`,
                }}
              >
                Balance: {fmtINR(balance)}
              </span>
            </div>
          </section>

          {/* APPROVALS, TAX & HSRP CONTROL */}
          <section className="m6-card" style={{ flexShrink: 0 }}>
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
                <span>1. OK for Passing - SM/GM</span>
                <button
                  type="button"
                  className={active.approvals.passingOk ? "m6-pill-ok" : "m6-pill-pend"}
                  onClick={() => {
                    handleUpdateApprovals(
                      { passingOk: !active.approvals.passingOk },
                      !active.approvals.passingOk
                        ? "Step 1: OK for Passing - SM/GM approved!"
                        : "Step 1: OK for Passing - SM/GM reverted."
                    );
                  }}
                >
                  {active.approvals.passingOk ? "Approved" : "Pending"}
                </button>
                <input
                  value={active.approvals.passingName}
                  placeholder="Type Name"
                  style={{ height: 22, border: "1px solid #cbd5e1", borderRadius: 5, padding: "0 5px", fontSize: "calc(11px * var(--yh-scale))" }}
                  onChange={(e) => patchActive({ approvals: { ...active.approvals, passingName: e.target.value } })}
                />
              </div>

              <div className="m6-app-row mand" style={!active.approvals.passingOk && !active.approvals.accountsOk ? { opacity: 0.65 } : undefined}>
                <span style={{ whiteSpace: "nowrap" }}>2. Accounts Ok for Passing *</span>
                <button
                  type="button"
                  className={active.approvals.accountsOk ? "m6-pill-ok" : "m6-pill-pend"}
                  onClick={() => {
                    if (!active.approvals.accountsOk && !active.approvals.passingOk) {
                      showToast("Blocked: SM/GM approval (Step 1) is required before Accounts OK.");
                      return;
                    }
                    if (role !== "Accounts" && role !== "Admin") {
                      showToast("Locked: Switch Role to Accounts or Admin.");
                      return;
                    }
                    handleUpdateApprovals(
                      {
                        accountsOk: !active.approvals.accountsOk,
                        taxPressName: !active.approvals.accountsOk ? role : "",
                      },
                      !active.approvals.accountsOk ? "Step 2: Accounts OK approved!" : "Accounts OK reverted."
                    );
                  }}
                >
                  {active.approvals.accountsOk ? "Approved" : "Pending"}
                </button>
                <span style={{ color: "#64748b", fontSize: "calc(11px * var(--yh-scale))" }}>
                  {active.approvals.accountsOk && active.approvals.taxPressName
                    ? `By ${active.approvals.taxPressName}`
                    : "Accounts ID Only"}
                </span>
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
                  style={{ height: 22, border: "1px solid #cbd5e1", borderRadius: 5, padding: "0 5px", fontSize: "calc(11px * var(--yh-scale))" }}
                  onChange={(e) => patchActive({ approvals: { ...active.approvals, taxPressName: e.target.value } })}
                />
              </div>

              <div
                className="m6-app-row"
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 0,
                  padding: "4px 8px",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 6,
                    paddingRight: 10,
                    borderRight: "1px solid #e2e8f0",
                    whiteSpace: "nowrap",
                    minWidth: 0,
                  }}
                >
                  <span>Tax</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                    <span className={active.approvals.taxPaid ? "m6-pill-ok" : "m6-pill-pend"} style={{ whiteSpace: "nowrap" }}>
                      {active.approvals.taxPaid ? "Paid" : "Unpaid"}
                    </span>
                    {(() => {
                      const taxDoc = active.docs.find((d) => d.key === "tax");
                      const hasTax = Boolean(taxDoc?.uploaded);
                      return (
                        <button
                          type="button"
                          title={hasTax ? "Click to view Tax Receipt" : "Tax Receipt not uploaded yet (upload in Document Vault)"}
                          aria-label="View Tax Receipt"
                          style={{
                            width: 22,
                            height: 22,
                            flexShrink: 0,
                            borderRadius: 6,
                            padding: 0,
                            display: "grid",
                            placeItems: "center",
                            cursor: "pointer",
                            background: hasTax ? "#dcfce7" : "#fee2e2",
                            color: hasTax ? "#166534" : "#dc2626",
                            border: `1px solid ${hasTax ? "#86efac" : "#fca5a5"}`,
                          }}
                          onClick={() => {
                            if (!taxDoc || !taxDoc.uploaded) {
                              showToast("Tax Receipt not uploaded yet — upload it in Document Vault.");
                              return;
                            }
                            setViewerTarget({
                              title: taxDoc.name,
                              filename: taxDoc.filename,
                              uploaded: taxDoc.uploaded,
                              sizeKB: taxDoc.sizeKB,
                              lowQuality: taxDoc.lowQuality,
                              subtitle: taxDoc.ocrMismatch || taxDoc.aiNote || "Tax Receipt",
                              dataUrl: taxDoc.dataUrl,
                              storagePath: taxDoc.storagePath,
                              docKey: taxDoc.key,
                            });
                          }}
                        >
                          <IconView />
                        </button>
                      );
                    })()}
                  </span>
                </span>
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 6,
                    paddingLeft: 10,
                    whiteSpace: "nowrap",
                    minWidth: 0,
                  }}
                >
                  <span>HSRP</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                    <button
                      type="button"
                      className={active.approvals.hsrpOrdered ? "m6-pill-ok" : "m6-pill-pend"}
                      style={{ whiteSpace: "nowrap" }}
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
                      {active.approvals.hsrpOrdered ? "Ordered" : "Pending"}
                    </button>
                    {(() => {
                      const dishaDoc = active.docs.find((d) => d.key === "disha_pic");
                      const hasDisha = Boolean(dishaDoc?.uploaded);
                      return (
                        <button
                          type="button"
                          title={hasDisha ? "Click to view Disha Portal Pic" : "Disha Portal Pic not uploaded yet (upload in Document Vault)"}
                          aria-label="View Disha Portal Pic"
                          style={{
                            width: 22,
                            height: 22,
                            flexShrink: 0,
                            borderRadius: 6,
                            padding: 0,
                            display: "grid",
                            placeItems: "center",
                            cursor: "pointer",
                            background: hasDisha ? "#dcfce7" : "#fee2e2",
                            color: hasDisha ? "#166534" : "#dc2626",
                            border: `1px solid ${hasDisha ? "#86efac" : "#fca5a5"}`,
                          }}
                          onClick={() => {
                            if (!dishaDoc || !dishaDoc.uploaded) {
                              showToast("Disha Portal Pic not uploaded yet — upload it in Document Vault.");
                              return;
                            }
                            setViewerTarget({
                              title: dishaDoc.name,
                              filename: dishaDoc.filename,
                              uploaded: dishaDoc.uploaded,
                              sizeKB: dishaDoc.sizeKB,
                              lowQuality: dishaDoc.lowQuality,
                              subtitle: dishaDoc.ocrMismatch || dishaDoc.aiNote || "Disha Portal Pic",
                              dataUrl: dishaDoc.dataUrl,
                              storagePath: dishaDoc.storagePath,
                              docKey: dishaDoc.key,
                            });
                          }}
                        >
                          <IconView />
                        </button>
                      );
                    })()}
                  </span>
                </span>
              </div>

              <div className="m6-app-row">
                <span>HSRP Recd / Delivery</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <span className={active.approvals.hsrpRecdDate ? "m6-pill-ok" : "m6-pill-pend"}>
                    {active.approvals.hsrpRecdDate ? "Plate Recd ✓" : "Awaiting"}
                  </span>
                  {(() => {
                    const hsrpDoc = active.docs.find((d) => d.key === "hsrp");
                    const hasHsrp = Boolean(hsrpDoc?.uploaded);
                    return (
                      <button
                        type="button"
                        title={hasHsrp ? "Click to view HSRP Pic" : "HSRP Pic not uploaded yet (upload in Document Vault)"}
                        aria-label="View HSRP Pic"
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 7,
                          padding: 0,
                          display: "grid",
                          placeItems: "center",
                          cursor: "pointer",
                          background: hasHsrp ? "#dcfce7" : "#fee2e2",
                          color: hasHsrp ? "#166534" : "#dc2626",
                          border: `1px solid ${hasHsrp ? "#86efac" : "#fca5a5"}`,
                        }}
                        onClick={() => {
                          if (!hsrpDoc || !hsrpDoc.uploaded) {
                            showToast("HSRP Pic not uploaded yet — upload it in Document Vault.");
                            return;
                          }
                          setViewerTarget({
                            title: hsrpDoc.name,
                            filename: hsrpDoc.filename,
                            uploaded: hsrpDoc.uploaded,
                            sizeKB: hsrpDoc.sizeKB,
                            lowQuality: hsrpDoc.lowQuality,
                            subtitle: hsrpDoc.ocrMismatch || hsrpDoc.aiNote || "HSRP Pic",
                            dataUrl: hsrpDoc.dataUrl,
                            storagePath: hsrpDoc.storagePath,
                            docKey: hsrpDoc.key,
                          });
                        }}
                      >
                        <IconView />
                      </button>
                    );
                  })()}
                </span>
                <DatePicker
                  compact
                  value={active.approvals.hsrpRecdDate ?? ""}
                  onChange={(val) => {
                    if (!active.approvals.accountsOk) {
                      showToast("Blocked: Accounts OK required before HSRP Recd.");
                      return;
                    }
                    handleUpdateApprovals(
                      { hsrpRecdDate: val, hsrpOrdered: val ? true : active.approvals.hsrpOrdered },
                      val ? "HSRP Received Date saved — ready for delivery!" : "HSRP Received Date cleared."
                    );
                  }}
                />
              </div>
            </div>
          </section>
          </div>
          </div>
          )}
        </div>

        {/* COLUMN 3: FULL-HEIGHT UNIFIED DOCUMENT VAULT (Cockpit tab only) */}
        {cockpitTab === "cockpit" && (
        <DocumentVault
          customer={active}
          role={role}
          onUpdateDoc={handleUpdateDoc}
          onViewDoc={handleViewDocItem}
          onDownloadDoc={handleDownloadDocFile}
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
          onDocsMergedOverride={(note) => {
            const at = new Date().toISOString();
            const entry: BookingAuditEntry = {
              id: `aud-${Date.now()}-bh`,
              at,
              user: role,
              source: "BS Desk",
              action: "BH/CSD Docs Override",
              detail: note,
            };
            patchActive({
              approvals: {
                ...active.approvals,
                docsMergedOverrideBy: role,
                docsMergedOverrideAt: at,
                docsMergedOverrideNote: note,
              },
              auditLog: [...(active.auditLog || []), entry],
            });
            showToast("BH/CSD merged-docs override saved — unlocked for RTO once Accounts OK is ticked.");
          }}
          onClearDocsMergedOverride={() => {
            const entry: BookingAuditEntry = {
              id: `aud-${Date.now()}-bh-clr`,
              at: new Date().toISOString(),
              user: role,
              source: "BS Desk",
              action: "BH/CSD Override Removed",
              detail: "Reverted to strict per-slot document check",
            };
            patchActive({
              approvals: {
                ...active.approvals,
                docsMergedOverrideBy: undefined,
                docsMergedOverrideAt: undefined,
                docsMergedOverrideNote: undefined,
              },
              auditLog: [...(active.auditLog || []), entry],
            });
            showToast("BH/CSD override removed.");
          }}
          onToast={showToast}
        />
        )}
      </main>

      <PhoneQrModal open={qrOpen} booking={active} onClose={() => setQrOpen(false)} onToast={showToast} />

      {dupModal && (
        <DuplicatePhoneModal
          phone={dupModal.phone}
          matches={dupModal.matches}
          onOpenExisting={(bookingNo) => {
            const idx = customers.findIndex(
              (c) => c.bookingNo.toLowerCase() === bookingNo.toLowerCase()
            );
            setDupModal(null);
            if (idx >= 0) selectCustomer(idx);
          }}
          onChangeNumber={() => {
            setDupModal(null);
            confirmedDupPhoneRef.current = null;
            setNewDraft((prev) => (prev ? { ...prev, phone: "" } : prev));
          }}
          onConfirmProceed={() => {
            const confirmedMatches = dupModal.matches;
            confirmedDupPhoneRef.current = dupModal.phone;
            setDupModal(null);
            if (newDraft && (newDraft.name || "").trim()) {
              finalizeNewDraft(newDraft, confirmedMatches);
            } else {
              showToast("Confirmed as a different booking. Enter First Name to auto-save.");
            }
          }}
        />
      )}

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
            storagePath: doc.storagePath,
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
            fontSize: "calc(12.5px * var(--yh-scale))",
            fontWeight: 600,
            boxShadow: "0 12px 28px rgba(15,23,42,0.28)",
            zIndex: 95,
          }}
        >
          {toastMsg}
        </div>
      )}
        </div>
      </div>
    </div>
  );
}
