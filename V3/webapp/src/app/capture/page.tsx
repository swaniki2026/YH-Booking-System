"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DocCornerCropper } from "@/components/DocCornerCropper";
import { MobileNewBooking } from "@/components/MobileNewBooking";
import { useBackHandler } from "@/lib/useBackButton";
import type { BookingRecord } from "@/lib/types";
import { evaluateSmartKycAndRto, getClientFolderName } from "@/lib/model-master";
import { packageFilesAsPdfUnder200KB } from "@/lib/pdf-packager";

interface SearchResult {
  bookingNo: string;
  name: string;
  phone: string;
  model: string;
  bookingDate: string;
  chassisNo: string;
}

function PhoneCaptureInner() {
  const params = useSearchParams();
  const token = params.get("t") || "";
  const bookingParam = params.get("b") || "";
  const isCustomerMode = (params.get("mode") || "").toLowerCase() === "kyc";
  const isStaffSearchMode = !token && !bookingParam;

  const [staffPin, setStaffPin] = useState("");
  const [pinVerified, setPinVerified] = useState(false);
  const [pinError, setPinError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [selectedBookingNo, setSelectedBookingNo] = useState(bookingParam);
  const [tagMode, setTagMode] = useState<"docs" | "receipts">("docs");

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [folderName, setFolderName] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [loading, setLoading] = useState(!isStaffSearchMode);

  const [capturedFiles, setCapturedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [pdfDataUrl, setPdfDataUrl] = useState<string>("");
  const [sizeKB, setSizeKB] = useState<number>(0);
  const [selectedDocKey, setSelectedDocKey] = useState<string>("");
  const [aiGuessKey, setAiGuessKey] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [pendingCrop, setPendingCrop] = useState<{ file: File; append: boolean } | null>(null);
  const [showKycGuide, setShowKycGuide] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [showNewBooking, setShowNewBooking] = useState(false);

  // Back-button support for Mobile Assist: step back through overlays & screens before exiting
  useBackHandler(pendingCrop !== null, () => setPendingCrop(null));
  useBackHandler(showKycGuide, () => setShowKycGuide(false));
  useBackHandler(capturedFiles.length > 0 && pendingCrop === null, () => {
    setCapturedFiles([]);
    setPreviewUrls([]);
    setPdfDataUrl("");
    setSizeKB(0);
    setSelectedDocKey("");
  });
  useBackHandler(showNewBooking, () => setShowNewBooking(false));
  useBackHandler(
    isStaffSearchMode && Boolean(booking) && !showNewBooking && capturedFiles.length === 0 && pendingCrop === null && !showKycGuide,
    () => {
      setBooking(null);
      setSelectedBookingNo("");
    }
  );

  const camRef = useRef<HTMLInputElement>(null);
  const addPageCamRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBoxWrapRef = useRef<HTMLDivElement>(null);
  const searchSeqRef = useRef(0);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isCustomerMode) return;
    try {
      const dismissed = window.localStorage.getItem("yh_kyc_guide_dismissed_v1");
      if (dismissed !== "1") setShowKycGuide(true);
    } catch {
      setShowKycGuide(true);
    }
  }, [isCustomerMode]);

  useEffect(() => {
    if (!isStaffSearchMode) return;
    try {
      const saved = window.sessionStorage.getItem("yh_staff_pin_ok");
      if (saved) {
        setStaffPin(saved);
        setPinVerified(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [isStaffSearchMode]);

  useEffect(() => {
    if (isStaffSearchMode && !selectedBookingNo) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      setLoading(true);
      setErrMsg("");
      try {
        const qs = token ? `t=${encodeURIComponent(token)}` : `b=${encodeURIComponent(selectedBookingNo)}`;
        const res = await fetch(`/api/v2/capture/token?${qs}`);
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          booking?: BookingRecord;
          folderName?: string;
          expiresAt?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.ok || !data.booking) {
          setErrMsg(data.error || "Link expired or invalid.");
          return;
        }
        setBooking(data.booking);
        setFolderName(data.folderName || getClientFolderName(data.booking));
        setExpiresAt(data.expiresAt || "");
      } catch {
        if (!cancelled) setErrMsg("Could not connect to Yash Honda server.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token, selectedBookingNo, isStaffSearchMode]);

  async function runStaffSearch(pinToUse: string, q: string, openDropdown = false) {
    const seq = ++searchSeqRef.current;
    setSearching(true);
    setPinError("");
    try {
      const res = await fetch("/api/v2/capture/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinToUse, q }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; results?: SearchResult[] };
      if (seq !== searchSeqRef.current) return;
      if (!res.ok || !data.ok) {
        setPinError(data.error || "Invalid PIN");
        setPinVerified(false);
        try {
          window.sessionStorage.removeItem("yh_staff_pin_ok");
        } catch {
          // ignore
        }
        return;
      }
      const rows = data.results || [];
      setPinVerified(true);
      setSearchResults(rows);
      setActiveIdx(rows.length > 0 && q.trim() ? 0 : -1);
      if (openDropdown) setShowSuggestions(true);
      try {
        window.sessionStorage.setItem("yh_staff_pin_ok", pinToUse);
      } catch {
        // ignore
      }
    } catch {
      if (seq === searchSeqRef.current) setPinError("Network error. Please retry.");
    } finally {
      if (seq === searchSeqRef.current) setSearching(false);
    }
  }

  // Live autocomplete search as user types in Mobile Assist
  useEffect(() => {
    if (!isStaffSearchMode || !pinVerified || booking || showNewBooking) return;
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      void runStaffSearch(staffPin, searchQuery, searchQuery.trim().length > 0);
    }, 180);
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, pinVerified, isStaffSearchMode, booking, showNewBooking]);

  // Global keyboard shortcuts for Mobile Assist search (Ctrl+K or '/' focuses search, Esc closes dropdown)
  useEffect(() => {
    if (!isStaffSearchMode || !pinVerified || booking || showNewBooking) return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const inField = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        setShowSuggestions(true);
        return;
      }
      if (!inField && e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setShowSuggestions(true);
      }
    }
    function onClickOutside(e: MouseEvent) {
      if (searchBoxWrapRef.current && !searchBoxWrapRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [isStaffSearchMode, pinVerified, booking, showNewBooking]);

  const kycEval = useMemo(() => (booking ? evaluateSmartKycAndRto(booking) : null), [booking]);

  const sortedDocs = useMemo(() => {
    if (!booking || !kycEval) return [];
    const baseKycKeys = new Set(["pan", "aadhaar", "rent", "light", "voter", "passport"]);
    const bt = (booking.bookingType || "Normal").toLowerCase();
    const visibleDocs = isCustomerMode
      ? booking.docs.filter((d) => {
          const k = d.key.toLowerCase();
          if (baseKycKeys.has(k)) return true;
          if (bt === "csd" && k.startsWith("csd")) return true;
          if (bt === "bh" && (k === "form60" || k.startsWith("bh_") || k === "corp")) return true;
          if (bt === "corporate" && (k === "form60" || k === "corp_gst" || k === "corp" || k === "gst")) return true;
          return false;
        })
      : booking.docs;

    return [...visibleDocs].sort((a, b) => {
      const score = (d: typeof a) => {
        if (d.key === aiGuessKey) return 0;
        if (!d.uploaded && kycEval.requiredKeys.has(d.key)) return 1;
        if (!d.uploaded) return 2;
        return 3;
      };
      return score(a) - score(b);
    });
  }, [booking, kycEval, aiGuessKey, isCustomerMode]);

  async function rebuildPdf(nextFiles: File[]) {
    if (nextFiles.length === 0 || !booking) return;
    setBusy(true);
    try {
      const urls = nextFiles.map((f) => (f.type.startsWith("image/") ? URL.createObjectURL(f) : "PDF"));
      setCapturedFiles(nextFiles);
      setPreviewUrls((prev) => {
        prev.forEach((u) => {
          if (u.startsWith("blob:")) URL.revokeObjectURL(u);
        });
        return urls;
      });
      setActivePageIdx(urls.length - 1);

      const packaged = await packageFilesAsPdfUnder200KB(nextFiles);
      setPdfDataUrl(packaged.pdfDataUrl);
      setSizeKB(packaged.sizeKB);

      if (!selectedDocKey) {
        const firstMissing =
          booking.docs.find((d) => !d.uploaded && kycEval?.requiredKeys.has(d.key)) ?? booking.docs[0];
        if (firstMissing) {
          setSelectedDocKey(firstMissing.key);
          setAiGuessKey(firstMissing.key);
        }
      }
      setToast(
        nextFiles.length > 1
          ? `Combined ${nextFiles.length} pages into 1 PDF (${packaged.sizeKB} KB <= 190 KB).`
          : `PDF ready (${packaged.sizeKB} KB <= 190 KB). Tap "+ Add Back" if 2-sided.`
      );
    } catch {
      setToast("Could not process file. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePickedFiles(e: React.ChangeEvent<HTMLInputElement>, append: boolean) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;
    if (picked.length === 1 && picked[0].type.startsWith("image/")) {
      setPendingCrop({ file: picked[0], append });
      return;
    }
    const nextFiles = append ? [...capturedFiles, ...picked] : picked;
    await rebuildPdf(nextFiles);
  }

  function resetCapture() {
    setCapturedFiles([]);
    setPreviewUrls((prev) => {
      prev.forEach((u) => {
        if (u.startsWith("blob:")) URL.revokeObjectURL(u);
      });
      return [];
    });
    setPdfDataUrl("");
    setSizeKB(0);
    setActivePageIdx(0);
  }

  async function handleSubmitUpload() {
    if (!booking || !selectedDocKey || !pdfDataUrl) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v2/capture/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token || undefined,
          bookingNo: booking.bookingNo,
          docKey: selectedDocKey,
          pdfDataUrl,
          sizeKB,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        filename?: string;
        booking?: BookingRecord;
      };
      if (!res.ok || !data.ok || !data.booking) {
        setToast(data.error || "Upload failed");
        return;
      }
      setBooking(data.booking);
      setToast(`Saved ${data.filename} (${capturedFiles.length}p · ${sizeKB} KB) into ${folderName}/`);
      resetCapture();
      setSelectedDocKey("");
    } catch {
      setToast("Network error while uploading.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f8fafc", color: "#0f172a" }}>
        Loading Phone Assist...
      </div>
    );
  }

  async function sendWhatsAppKyc(bookingNo: string, customerName: string, phone: string, model: string) {
    const cleanPhone = (phone || "").replace(/\D/g, "");
    const link = `${window.location.origin}/k/${encodeURIComponent(bookingNo)}`;
    const msg = `Namaste ${customerName || "Customer"}, please upload your KYC documents for your Honda ${model || ""} booking (${bookingNo}) here:\n${link}\n\nThis is an automated message — replies are not monitored. For further assistance, please reach out to the sales representative that assisted you.`;
    try {
      const waRes = await fetch("/api/v2/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          customerName: customerName || "Customer",
          model: model || "Honda",
          bookingNo,
          link,
          mode: "template",
        }),
      }).catch(() => null);
      if (waRes && waRes.ok) {
        setToast(`KYC link sent via WhatsApp to ${phone}!`);
        return;
      }
      if (cleanPhone.length >= 10) {
        const wa = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
        window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
        setToast("Opening WhatsApp with KYC link…");
      } else {
        setToast("Invalid customer mobile number.");
      }
    } catch {
      setToast("Could not send WhatsApp KYC link.");
    }
  }

  // Mode B: Direct phone open (no QR token) -> Staff PIN gate + Search + Staff-only New Booking
  if (isStaffSearchMode && !booking) {
    if (pinVerified && showNewBooking) {
      return (
        <MobileNewBooking
          onCancel={() => setShowNewBooking(false)}
          onScanNow={(bNo) => {
            setShowNewBooking(false);
            setSelectedBookingNo(bNo);
          }}
          onSendKyc={sendWhatsAppKyc}
        />
      );
    }

    return (
      <div style={{ height: "100dvh", overflowY: "auto", background: "#f7f8fa", display: "flex", flexDirection: "column" }}>
        <header style={{ background: "linear-gradient(90deg, #b80d28 0%, #d41432 100%)", color: "#fff", padding: "14px 16px" }}>
          <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, opacity: 0.9 }}>YASH HONDA · PHONE ASSIST</div>
          <div style={{ fontSize: "calc(17px * var(--yh-scale))", fontWeight: 800, marginTop: 2 }}>
            {pinVerified ? "Find Client to Upload Docs" : "Staff PIN Required"}
          </div>
        </header>

        <div style={{ padding: 16, maxWidth: 480, width: "100%", margin: "0 auto", flex: 1 }}>
          {!pinVerified ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runStaffSearch(staffPin, "");
              }}
              style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #e2e8f0", marginTop: 18 }}
            >
              <div style={{ fontSize: "calc(14px * var(--yh-scale))", fontWeight: 700, color: "#0f172a", marginBottom: 6 }}>Enter 4-Digit Staff PIN</div>
              <p style={{ fontSize: "calc(12.5px * var(--yh-scale))", color: "#64748b", margin: "0 0 14px" }}>
                For dealership staff opening Phone Assist without a desktop QR code.
              </p>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                placeholder="••••"
                value={staffPin}
                onChange={(e) => setStaffPin(e.target.value)}
                style={{
                  width: "100%",
                  fontSize: "calc(24px * var(--yh-scale))",
                  letterSpacing: 8,
                  textAlign: "center",
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: "2px solid #cbd5e1",
                  outline: "none",
                }}
              />
              {pinError && (
                <div style={{ color: "#b91c1c", fontSize: "calc(12.5px * var(--yh-scale))", fontWeight: 700, marginTop: 8, textAlign: "center" }}>
                  {pinError}
                </div>
              )}
              <button
                type="submit"
                disabled={searching || !staffPin.trim()}
                style={{
                  width: "100%",
                  marginTop: 14,
                  background: "#c8102e",
                  color: "#fff",
                  border: "none",
                  borderRadius: 12,
                  padding: 13,
                  fontSize: "calc(14px * var(--yh-scale))",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {searching ? "Checking..." : "Unlock Client Search"}
              </button>
            </form>
          ) : (
            <div>
              {/* Staff-only + New Booking button */}
              <button
                type="button"
                onClick={() => setShowNewBooking(true)}
                style={{
                  width: "100%",
                  background: "#c80025",
                  color: "#fff",
                  border: "none",
                  borderRadius: 15,
                  padding: "14px 16px",
                  marginBottom: 12,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  textAlign: "left",
                  boxShadow: "0 8px 20px rgba(200,0,37,0.2)",
                  cursor: "pointer",
                }}
              >
                <div>
                  <div style={{ fontSize: "calc(16.5px * var(--yh-scale))", fontWeight: 600 }}>+ New Booking</div>
                  <div style={{ fontSize: "calc(12px * var(--yh-scale))", opacity: 0.9, marginTop: 2 }}>Takes ~45s · Pricing auto-fills from Master</div>
                </div>
                <span style={{ width: 38, height: 38, borderRadius: 11, background: "rgba(255,255,255,0.18)", display: "grid", placeItems: "center", fontSize: "calc(22px * var(--yh-scale))", fontWeight: 600 }}>
                  +
                </span>
              </button>

              <div ref={searchBoxWrapRef} style={{ position: "relative", marginBottom: 12 }}>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (showSuggestions && activeIdx >= 0 && searchResults[activeIdx]) {
                      setShowSuggestions(false);
                      setSelectedBookingNo(searchResults[activeIdx].bookingNo);
                      return;
                    }
                    void runStaffSearch(staffPin, searchQuery, true);
                  }}
                  style={{ display: "flex", gap: 8 }}
                >
                  <input
                    ref={searchInputRef}
                    type="search"
                    autoFocus
                    autoComplete="off"
                    role="combobox"
                    aria-expanded={showSuggestions && searchResults.length > 0}
                    aria-autocomplete="list"
                    aria-controls="mobile-assist-suggestions"
                    placeholder="Search name, phone, or chassis... (Ctrl+K)"
                    value={searchQuery}
                    onFocus={() => {
                      if (searchResults.length > 0) setShowSuggestions(true);
                    }}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowSuggestions(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        if (!showSuggestions) setShowSuggestions(true);
                        if (searchResults.length > 0) {
                          setActiveIdx((prev) => (prev + 1) % searchResults.length);
                        }
                        return;
                      }
                      if (e.key === "ArrowUp") {
                        e.preventDefault();
                        if (!showSuggestions) setShowSuggestions(true);
                        if (searchResults.length > 0) {
                          setActiveIdx((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1));
                        }
                        return;
                      }
                      if (e.key === "Home" && showSuggestions && searchResults.length > 0) {
                        e.preventDefault();
                        setActiveIdx(0);
                        return;
                      }
                      if (e.key === "End" && showSuggestions && searchResults.length > 0) {
                        e.preventDefault();
                        setActiveIdx(searchResults.length - 1);
                        return;
                      }
                      if (e.key === "Escape") {
                        if (showSuggestions) {
                          e.preventDefault();
                          setShowSuggestions(false);
                        } else if (searchQuery) {
                          e.preventDefault();
                          setSearchQuery("");
                          setActiveIdx(-1);
                        }
                      }
                    }}
                    style={{
                      flex: 1,
                      padding: "11px 12px",
                      borderRadius: 10,
                      border: "1.5px solid #cbd5e1",
                      fontSize: "calc(14px * var(--yh-scale))",
                      background: "#fff",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    style={{
                      background: "#0f172a",
                      color: "#fff",
                      border: "none",
                      borderRadius: 10,
                      padding: "0 16px",
                      fontWeight: 700,
                      fontSize: "calc(13px * var(--yh-scale))",
                      cursor: "pointer",
                    }}
                  >
                    {searching ? "..." : "Find"}
                  </button>
                </form>

                {showSuggestions && (searchResults.length > 0 || (searchQuery.trim().length > 0 && !searching)) && (
                  <div
                    id="mobile-assist-suggestions"
                    role="listbox"
                    style={{
                      position: "absolute",
                      top: "calc(100% + 4px)",
                      left: 0,
                      right: 0,
                      zIndex: 40,
                      background: "#fff",
                      border: "1px solid #cbd5e1",
                      borderRadius: 12,
                      boxShadow: "0 14px 32px rgba(15,23,42,0.16)",
                      maxHeight: 260,
                      overflowY: "auto",
                    }}
                  >
                    {searchResults.length === 0 ? (
                      <div style={{ padding: "11px 13px", fontSize: "calc(12.5px * var(--yh-scale))", color: "#64748b" }}>
                        No bookings match &ldquo;{searchQuery.trim()}&rdquo;
                      </div>
                    ) : (
                      searchResults.slice(0, 8).map((r, idx) => {
                        const isHi = idx === activeIdx;
                        return (
                          <button
                            key={`sug-${r.bookingNo}`}
                            type="button"
                            role="option"
                            aria-selected={isHi}
                            onMouseEnter={() => setActiveIdx(idx)}
                            onClick={() => {
                              setShowSuggestions(false);
                              setSelectedBookingNo(r.bookingNo);
                            }}
                            style={{
                              width: "100%",
                              textAlign: "left",
                              border: "none",
                              borderBottom: idx < Math.min(searchResults.length, 8) - 1 ? "1px solid #f1f5f9" : "none",
                              background: isHi ? "#fde8ec" : "#fff",
                              padding: "9px 12px",
                              cursor: "pointer",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: "calc(13.5px * var(--yh-scale))", fontWeight: 700, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {r.name}
                              </div>
                              <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {r.phone || "No phone"} · {r.model}
                              </div>
                            </div>
                            <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 700, color: "#c80025", flexShrink: 0 }}>
                              {r.bookingNo}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {searchResults.length === 0 ? (
                <div style={{ textAlign: "center", color: "#64748b", fontSize: "calc(13px * var(--yh-scale))", padding: 24, background: "#fff", borderRadius: 12, border: "1px dashed #cbd5e1" }}>
                  Type a name, phone number, or chassis to see instant suggestions. Use <strong>↑/↓</strong> and <strong>Enter</strong> to open.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {searchResults.map((r, idx) => (
                    <div
                      key={r.bookingNo}
                      tabIndex={0}
                      role="button"
                      onClick={() => setSelectedBookingNo(r.bookingNo)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedBookingNo(r.bookingNo);
                        }
                      }}
                      style={{
                        textAlign: "left",
                        background: idx === activeIdx ? "#fff5f6" : "#fff",
                        border: idx === activeIdx ? "1.5px solid #c80025" : "1px solid #e5e7eb",
                        borderRadius: 13,
                        padding: "11px 13px",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        outline: "none",
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                          <strong style={{ fontSize: "calc(14.5px * var(--yh-scale))", color: "#111827" }}>{r.name}</strong>
                          <span style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, color: "#c80025" }}>{r.bookingNo}</span>
                        </div>
                        <div style={{ fontSize: "calc(12.5px * var(--yh-scale))", color: "#64748b", marginTop: 2 }}>
                          {r.phone || "No phone"} · {r.model} · {r.bookingDate}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBookingNo(r.bookingNo);
                          }}
                          style={{
                            flex: 1,
                            height: 32,
                            borderRadius: 8,
                            border: "1px solid #e5e7eb",
                            background: "#f8fafc",
                            color: "#111827",
                            fontSize: "calc(12px * var(--yh-scale))",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          📷 Scan Docs
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void sendWhatsAppKyc(r.bookingNo, r.name, r.phone, r.model);
                          }}
                          style={{
                            flex: 1,
                            height: 32,
                            borderRadius: 8,
                            border: "none",
                            background: "#166534",
                            color: "#fff",
                            fontSize: "calc(12px * var(--yh-scale))",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          💬 Customer KYC
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (errMsg || !booking) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f8fafc" }}>
        <div style={{ maxWidth: 360, background: "#fff", borderRadius: 16, padding: 20, textAlign: "center", border: "1px solid #fecaca" }}>
          <div style={{ fontWeight: 700, fontSize: "calc(16px * var(--yh-scale))", color: "#b91c1c" }}>Link Unavailable</div>
          <p style={{ fontSize: "calc(13px * var(--yh-scale))", color: "#475569", marginTop: 8 }}>{errMsg || "Please request a new QR code from Desktop Cockpit."}</p>
        </div>
      </div>
    );
  }

  const nextReceiptNum = (booking.receipts?.length || 0) + 1;
  const nextReceiptLabel = `R${nextReceiptNum}`;
  const isReceiptSelected = tagMode === "receipts" && selectedDocKey.startsWith("receipt:");
  const customerName = [booking.name, booking.middleName, booking.lastName].filter(Boolean).join(" ").trim();
  const selectedDoc = isReceiptSelected ? undefined : booking.docs.find((d) => d.key === selectedDocKey);
  const expText = expiresAt
    ? `Valid till ${new Date(expiresAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}`
    : "6h / 9 PM IST";
  const currentPreview = previewUrls[activePageIdx] || "";

  return (
    <div style={{ height: "100dvh", display: "flex", flexDirection: "column", background: "#f8fafc", overflow: "hidden" }}>
      <header style={{ background: "linear-gradient(90deg, #b80d28 0%, #d41432 100%)", color: "#fff", padding: "10px 14px", flexShrink: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "calc(11px * var(--yh-scale))", fontWeight: 600, opacity: 0.9 }}>
          <span>YASH HONDA · PHONE ASSIST{isCustomerMode ? " (CUSTOMER)" : ""}</span>
          {isStaffSearchMode ? (
            <button
              type="button"
              onClick={() => {
                setBooking(null);
                setSelectedBookingNo("");
                resetCapture();
              }}
              style={{
                background: "rgba(255,255,255,0.22)",
                border: "none",
                color: "#fff",
                borderRadius: 6,
                padding: "2px 8px",
                fontSize: "calc(10.5px * var(--yh-scale))",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Switch Client
            </button>
          ) : (
            <span>{expText}</span>
          )}
        </div>
        <div style={{ fontSize: "calc(19px * var(--yh-scale))", fontWeight: 600, marginTop: 4, letterSpacing: "-0.015em" }}>{customerName}</div>
        <div
          style={{
            marginTop: 4,
            display: "inline-block",
            background: "rgba(0,0,0,0.24)",
            padding: "3px 8px",
            borderRadius: 6,
            fontFamily: "ui-monospace, monospace",
            fontSize: "calc(11px * var(--yh-scale))",
            fontWeight: 600,
          }}
        >
          {folderName}/
        </div>
      </header>

      <input ref={camRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={(e) => handlePickedFiles(e, false)} />
      <input ref={addPageCamRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={(e) => handlePickedFiles(e, true)} />
      <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple style={{ display: "none" }} onChange={(e) => handlePickedFiles(e, false)} />

      {!pdfDataUrl ? (
        <div style={{ flex: 1, padding: 16, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div
            style={{
              background: "#fff",
              border: "1px solid #e5e7eb",
              borderRadius: 14,
              padding: "12px 14px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "calc(14px * var(--yh-scale))",
            }}
          >
            <span style={{ fontWeight: 600, color: "#334155" }}>Mandatory Docs Ready</span>
            <span
              style={{
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: 999,
                fontSize: "calc(11.5px * var(--yh-scale))",
                background: kycEval?.readyCount === kycEval?.requiredCount ? "#dcfce7" : "#fee2e2",
                color: kycEval?.readyCount === kycEval?.requiredCount ? "#15803d" : "#b91c1c",
              }}
            >
              {kycEval?.readyCount ?? 0} / {kycEval?.requiredCount ?? 0} Uploaded
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, margin: "auto 0" }}>
            <button
              type="button"
              disabled={busy}
              onClick={() => camRef.current?.click()}
              style={{
                background: "#c80025",
                color: "#fff",
                border: "none",
                borderRadius: 16,
                padding: "22px 18px",
                textAlign: "left",
                display: "flex",
                alignItems: "center",
                gap: 14,
                boxShadow: "0 10px 24px rgba(200, 0, 37, 0.22)",
                cursor: "pointer",
              }}
            >
              <span style={{ fontSize: "calc(28px * var(--yh-scale))" }}>📷</span>
              <div>
                <div style={{ fontSize: "calc(18px * var(--yh-scale))", fontWeight: 700 }}>Take Photo</div>
                <div style={{ fontSize: "calc(12px * var(--yh-scale))", opacity: 0.88, marginTop: 2 }}>Supports Front + Back in 1 PDF (≤ 190 KB)</div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              style={{
                background: "#fff",
                color: "#0f172a",
                border: "2px solid #cbd5e1",
                borderRadius: 18,
                padding: "24px 18px",
                textAlign: "left",
                display: "flex",
                alignItems: "center",
                gap: 14,
                cursor: "pointer",
              }}
            >
              <span style={{ fontSize: "calc(28px * var(--yh-scale))" }}>📁</span>
              <div>
                <div style={{ fontSize: "calc(18px * var(--yh-scale))", fontWeight: 700 }}>Upload File</div>
                <div style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#64748b", marginTop: 2 }}>Pick 1 or multiple images (WhatsApp / Gallery / PDF)</div>
              </div>
            </button>
          </div>

          <div style={{ textAlign: "center", fontSize: "calc(11.5px * var(--yh-scale))", color: "#475569", background: "#e2e8f0", padding: "9px 10px", borderRadius: 10, fontWeight: 600 }}>
            Front + Back photos are merged into one PDF (≤ 190 KB) &amp; saved to this customer&apos;s folder.
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
          {/* TOP 70% PREVIEW */}
          <div style={{ flex: 7, background: "#1e293b", position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "44px 14px 14px", minHeight: 0 }}>
            <div style={{ position: "absolute", top: 10, left: 10, right: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, zIndex: 2 }}>
              <span style={{ background: "#15803d", color: "#fff", fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, padding: "5px 9px", borderRadius: 999 }}>
                {capturedFiles.length}p PDF · {sizeKB} KB ✓
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => addPageCamRef.current?.click()}
                  style={{ background: "#0284c7", color: "#fff", border: "none", fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, padding: "5px 10px", borderRadius: 999, cursor: "pointer" }}
                >
                  ➕ Add Back / Page
                </button>
                <button
                  type="button"
                  onClick={resetCapture}
                  style={{ background: "rgba(15,23,42,0.85)", color: "#fff", border: "1px solid rgba(255,255,255,0.35)", fontSize: "calc(11px * var(--yh-scale))", fontWeight: 600, padding: "5px 10px", borderRadius: 999, cursor: "pointer" }}
                >
                  🔄 Retake
                </button>
              </div>
            </div>

            {currentPreview && currentPreview !== "PDF" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentPreview}
                alt={`Page ${activePageIdx + 1}`}
                style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 10, border: "2px solid #22c55e", objectFit: "contain" }}
              />
            ) : (
              <div style={{ background: "#fff", padding: 24, borderRadius: 12, textAlign: "center", fontWeight: 700 }}>
                PDF Document Ready ({sizeKB} KB)
              </div>
            )}

            {previewUrls.length > 1 && (
              <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                {previewUrls.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePageIdx(idx)}
                    style={{
                      padding: "3px 9px",
                      borderRadius: 999,
                      border: "none",
                      fontSize: "calc(11px * var(--yh-scale))",
                      fontWeight: 700,
                      cursor: "pointer",
                      background: idx === activePageIdx ? "#22c55e" : "rgba(255,255,255,0.22)",
                      color: idx === activePageIdx ? "#052e16" : "#fff",
                    }}
                  >
                    Page {idx + 1} {idx === 0 ? "(Front)" : idx === 1 ? "(Back)" : ""}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* BOTTOM 30% DOC / RECEIPT PICKER */}
          <div style={{ flex: 3.3, background: "#fff", borderTop: "2px solid #cbd5e1", padding: "10px 12px", display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 0 }}>
            <div>
              {!isCustomerMode ? (
                <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setTagMode("docs");
                      if (selectedDocKey.startsWith("receipt:")) setSelectedDocKey("");
                    }}
                    style={{
                      flex: 1,
                      padding: "6px 8px",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                      background: tagMode === "docs" ? "#0f172a" : "#f1f5f9",
                      color: tagMode === "docs" ? "#fff" : "#334155",
                      fontSize: "calc(11.5px * var(--yh-scale))",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Documents
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTagMode("receipts");
                      setSelectedDocKey(`receipt:${nextReceiptLabel}`);
                    }}
                    style={{
                      flex: 1,
                      padding: "6px 8px",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                      background: tagMode === "receipts" ? "#0f172a" : "#f1f5f9",
                      color: tagMode === "receipts" ? "#fff" : "#334155",
                      fontSize: "calc(11.5px * var(--yh-scale))",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Receipts (Next: {nextReceiptLabel})
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                  <span>Select Document Type:</span>
                  <span style={{ color: "#15803d" }}>Tap slot below</span>
                </div>
              )}

              {tagMode === "receipts" && !isCustomerMode ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", padding: "6px 2px" }}>
                  {(booking.receipts || []).map((r, i) => {
                    const isUp = Boolean(r.uploaded);
                    const slotKey = `receipt:idx:${i}`;
                    const isSel = selectedDocKey === slotKey;
                    const rLbl = r.label || `R${i + 1}`;
                    return isUp ? (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedDocKey(slotKey)}
                        style={{
                          background: "#dcfce7",
                          color: "#166534",
                          border: isSel ? "2px solid #0f172a" : "1px solid #86efac",
                          borderRadius: 8,
                          padding: "5px 9px",
                          fontSize: "calc(11.5px * var(--yh-scale))",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {rLbl} ✓ {r.sizeKB ? `· ${r.sizeKB} KB` : ""}
                      </button>
                    ) : (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedDocKey(slotKey)}
                        style={{
                          background: "#fee2e2",
                          color: "#991b1b",
                          border: isSel ? "2px solid #0f172a" : "1px solid #fca5a5",
                          borderRadius: 8,
                          padding: "5px 9px",
                          fontSize: "calc(11.5px * var(--yh-scale))",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {rLbl} (Upload)
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedDocKey(`receipt:${nextReceiptLabel}`)}
                    style={{
                      background: "#dbeafe",
                      color: "#1e40af",
                      border: selectedDocKey === `receipt:${nextReceiptLabel}` ? "2px solid #0f172a" : "1.5px solid #1d4ed8",
                      borderRadius: 8,
                      padding: "5px 11px",
                      fontSize: "calc(12px * var(--yh-scale))",
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    + New {nextReceiptLabel}
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, overflowY: "auto", maxHeight: 96 }}>
                  {sortedDocs.map((d) => {
                    const isReq = kycEval?.requiredKeys.has(d.key);
                    const bg = d.uploaded ? "#dcfce7" : isReq ? "#fee2e2" : "#ffedd5";
                    const col = d.uploaded ? "#166534" : isReq ? "#991b1b" : "#9a3412";
                    const sel = selectedDocKey === d.key;
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => setSelectedDocKey(d.key)}
                        style={{
                          border: sel ? "2px solid #111827" : "1px solid rgba(0,0,0,0.12)",
                          background: bg,
                          color: col,
                          borderRadius: 8,
                          padding: "5px 8px",
                          fontSize: "calc(11px * var(--yh-scale))",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {d.name} {d.uploaded ? "✓" : ""}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={busy || (!selectedDoc && !isReceiptSelected)}
              onClick={handleSubmitUpload}
              style={{
                width: "100%",
                marginTop: 8,
                background: "#15803d",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                padding: 12,
                fontSize: "calc(13.5px * var(--yh-scale))",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {busy
                ? "Uploading..."
                : isReceiptSelected
                  ? (() => {
                      const idxM = selectedDocKey.match(/^receipt:idx:(\d+)$/);
                      const lbl = idxM ? `R${Number(idxM[1]) + 1}` : nextReceiptLabel;
                      return `Upload Receipt as ${lbl} (${capturedFiles.length}p .pdf)`;
                    })()
                  : `Upload as ${selectedDoc?.name || "Document"} (${capturedFiles.length}p .pdf)`}
            </button>
          </div>
        </div>
      )}

      {pendingCrop && (
        <DocCornerCropper
          file={pendingCrop.file}
          onCancel={() => setPendingCrop(null)}
          onSkipFull={(orig) => {
            const append = pendingCrop.append;
            setPendingCrop(null);
            void rebuildPdf(append ? [...capturedFiles, orig] : [orig]);
          }}
          onConfirm={(cropped) => {
            const append = pendingCrop.append;
            setPendingCrop(null);
            void rebuildPdf(append ? [...capturedFiles, cropped] : [cropped]);
          }}
        />
      )}

      {showKycGuide && isCustomerMode && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.72)",
            zIndex: 80,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <div
            style={{
              background: "#fff",
              color: "#0f172a",
              borderRadius: 16,
              maxWidth: 380,
              width: "100%",
              padding: "20px 18px 16px",
              boxShadow: "0 20px 45px rgba(0,0,0,0.35)",
            }}
          >
            <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 800, color: "#b80d28", letterSpacing: 0.6 }}>
              YASH HONDA · QUICK GUIDE
            </div>
            <h2 style={{ fontSize: "calc(18px * var(--yh-scale))", fontWeight: 800, margin: "4px 0 12px" }}>
              How to upload your KYC documents
            </h2>
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: "calc(13.5px * var(--yh-scale))", lineHeight: 1.55, color: "#334155" }}>
              <li style={{ marginBottom: 8 }}>
                <strong>Scan the document:</strong> Take a clear photo (or pick from gallery). Use <em>+ Add Back / Page</em> if it&apos;s 2-sided.
              </li>
              <li style={{ marginBottom: 8 }}>
                <strong>Adjust corners &amp; filter:</strong> Drag the 4 corner rings to fit the page. Keep <strong>Magic Color</strong> (default) for best clarity, or pick <strong>B&amp;W Doc</strong> for plain text pages.
              </li>
              <li>
                <strong>Flatten &amp; submit:</strong> Tap <strong>Crop &amp; Flatten</strong>, choose the document type (PAN, Aadhaar, Light Bill, etc.), and tap <strong>Upload</strong>.
              </li>
            </ol>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginTop: 14,
                fontSize: "calc(12.5px * var(--yh-scale))",
                color: "#475569",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
              />
              Don&apos;t show this again
            </label>
            <button
              type="button"
              onClick={() => {
                if (dontShowAgain) {
                  try {
                    window.localStorage.setItem("yh_kyc_guide_dismissed_v1", "1");
                  } catch {
                    // ignore storage errors
                  }
                }
                setShowKycGuide(false);
              }}
              style={{
                width: "100%",
                marginTop: 14,
                background: "#15803d",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                padding: 12,
                fontSize: "calc(14px * var(--yh-scale))",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Got it, start scanning!
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          onClick={() => setToast("")}
          style={{
            position: "fixed",
            top: 58,
            left: 14,
            right: 14,
            background: "rgba(15, 23, 42, 0.94)",
            color: "#fff",
            padding: "9px 12px",
            borderRadius: 10,
            fontSize: "calc(12px * var(--yh-scale))",
            fontWeight: 600,
            textAlign: "center",
            boxShadow: "0 6px 18px rgba(0,0,0,0.28)",
            cursor: "pointer",
            zIndex: 60,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function PhoneCapturePage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading Phone Assist...</div>}>
      <PhoneCaptureInner />
    </Suspense>
  );
}
