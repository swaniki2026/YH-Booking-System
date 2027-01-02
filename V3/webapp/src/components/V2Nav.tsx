"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { UserRole } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";
import { uiAlert } from "./ConfirmDialog";
import { LocationFilterDropdown } from "./LocationFilterDropdown";

const FS_KEY = "yh_font_scale_v1";
type FontScale = "s" | "m" | "l";

const RAIL_ITEMS = [
  {
    href: "/",
    label: "Home",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    href: "/queue",
    label: "Queue",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  {
    href: "/bookings",
    label: "Bookings",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M4 6h16M4 12h16M4 18h10" />
      </svg>
    ),
  },
  {
    href: "/reports",
    label: "Reports",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M18 20V10M12 20V4M6 20v-6" />
      </svg>
    ),
  },
  {
    href: "/admin",
    label: "Admin",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

export function FontScaleToggle() {
  const [scale, setScale] = useState<FontScale>("s");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(FS_KEY) as FontScale | null;
      const valid: FontScale = saved === "m" || saved === "l" ? saved : "s";
      setScale(valid);
      document.documentElement.setAttribute("data-yh-fs", valid);
    } catch {
      document.documentElement.setAttribute("data-yh-fs", "s");
    }
  }, []);

  function applyScale(next: FontScale) {
    setScale(next);
    document.documentElement.setAttribute("data-yh-fs", next);
    try {
      window.localStorage.setItem(FS_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <div className="yh-fs-toggle" title="Text Size (saved across all pages)">
      {(["s", "m", "l"] as FontScale[]).map((k) => (
        <button key={k} type="button" className={scale === k ? "active" : ""} onClick={() => applyScale(k)}>
          {k.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function V2Rail() {
  const pathname = usePathname();
  const { role, setRole } = useV2Store();
  const [switchOpen, setSwitchOpen] = useState(false);
  const [popPos, setPopPos] = useState<{ left: number; bottom: number }>({ left: 76, bottom: 12 });
  const switchRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!switchOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        switchRef.current?.contains(target) ||
        popRef.current?.contains(target)
      ) {
        return;
      }
      setSwitchOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSwitchOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [switchOpen]);

  function toggleSwitchMenu() {
    if (!switchOpen && switchRef.current) {
      const rect = switchRef.current.getBoundingClientRect();
      setPopPos({
        left: Math.round(rect.right + 10),
        bottom: Math.max(10, Math.round(window.innerHeight - rect.bottom)),
      });
    }
    setSwitchOpen((v) => !v);
  }

  return (
    <aside className="yh-rail" aria-label="Primary Navigation">
      <Link href="/home" className="yh-rail-brand" style={{ gap: 3 }}>
        <img
          src="/icons/yh-icon-128.png"
          alt="Yash Honda"
          width={28}
          height={28}
          style={{ borderRadius: 7, marginBottom: 2, boxShadow: "0 2px 6px rgba(15,23,42,0.18)" }}
        />
        <span>YASH</span>HONDA
      </Link>
      {RAIL_ITEMS.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/" || pathname === "/home"
            : pathname?.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`yh-rail-link${active ? " active" : ""}`}
          >
            {item.icon}
            {item.label}
          </Link>
        );
      })}
      <div className="yh-rail-bottom">
        <Link
          className="yh-rail-link"
          href="/capture/install"
          title="Install Mobile Staff Assist App (Employees Only)"
          style={{ color: "#15803d", fontWeight: 600 }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="6" y="2" width="12" height="20" rx="2.5" />
            <line x1="12" y1="18" x2="12.01" y2="18" />
          </svg>
          Mobile
          <br />
          App
        </Link>
        <a
          className="yh-rail-link ext-cta"
          href="/downloads/swaniki-rto.xpi?v=3.3.12"
          title="Install / Update Firefox Extension (BS Extn v3.3.12)"
          onClick={(e) => {
            if (typeof navigator !== "undefined" && !/firefox/i.test(navigator.userAgent)) {
              e.preventDefault();
              void uiAlert("BS Extn (.xpi) is a Firefox extension. Open https://yhbs.swaniki.com in Mozilla Firefox and click 'Install Ext.' to install or update to v3.3.12 directly.", "Open in Firefox");
            }
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Install
          <br />
          Ext.
        </a>
        <div ref={switchRef} style={{ position: "relative" }}>
          <button
            type="button"
            className="yh-rail-link"
            onClick={toggleSwitchMenu}
            title="Switch Active Role"
            style={{
              width: "100%",
              border: switchOpen ? "1px solid #f3a6b4" : "1px solid transparent",
              background: switchOpen ? "#fff1f3" : "transparent",
              color: switchOpen ? "#c80025" : "#475569",
              cursor: "pointer",
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
            </svg>
            Switch
            <span
              style={{
                fontSize: "calc(9px * var(--yh-scale))",
                fontWeight: 600,
                padding: "0 5px",
                borderRadius: 99,
                background: switchOpen ? "#ffffff" : "#f1f5f9",
                color: switchOpen ? "#c80025" : "#334155",
                border: `1px solid ${switchOpen ? "#f3a6b4" : "#cbd5e1"}`,
                marginTop: 1,
              }}
            >
              {role}
            </span>
          </button>

          {switchOpen &&
            typeof document !== "undefined" &&
            createPortal(
              <div
                ref={popRef}
                style={{
                  position: "fixed",
                  left: popPos.left,
                  bottom: popPos.bottom,
                  width: 210,
                  background: "#ffffff",
                  border: "1px solid #cbd5e1",
                  borderRadius: 12,
                  padding: 8,
                  boxShadow: "0 18px 42px rgba(15,23,42,0.22)",
                  display: "grid",
                  gap: 3,
                  zIndex: 9999,
                  fontFamily: "var(--yh-font)",
                }}
              >
                <div
                  style={{
                    fontSize: "calc(10.5px * var(--yh-scale))",
                    fontWeight: 600,
                    color: "#64748b",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    padding: "3px 6px 6px",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  Switch Active Role
                </div>
                {(["Admin", "Manager", "Accounts", "Staff"] as UserRole[]).map((r) => {
                  const isActive = role === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setRole(r);
                        setSwitchOpen(false);
                      }}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "7px 9px",
                        borderRadius: 8,
                        border: `1px solid ${isActive ? "#f3a6b4" : "transparent"}`,
                        background: isActive ? "#fff1f3" : "transparent",
                        color: isActive ? "#c80025" : "#0f172a",
                        fontSize: "calc(12.5px * var(--yh-scale))",
                        fontWeight: isActive ? 600 : 500,
                        cursor: "pointer",
                        fontFamily: "var(--yh-font)",
                      }}
                    >
                      <span>{r}</span>
                      {isActive && <span>✓</span>}
                    </button>
                  );
                })}
                <div style={{ height: 1, background: "#e2e8f0", margin: "2px 0" }} />
                <Link
                  href="/login"
                  onClick={() => setSwitchOpen(false)}
                  style={{
                    fontSize: "calc(11.5px * var(--yh-scale))",
                    fontWeight: 500,
                    color: "#475569",
                    padding: "6px 9px",
                    borderRadius: 7,
                    textDecoration: "none",
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <span>Sign in / Account</span>
                  <span>→</span>
                </Link>
              </div>,
              document.body
            )}
        </div>
      </div>
    </aside>
  );
}

/** Kept for backwards compatibility with any component importing V2SubNav */
export function V2SubNav() {
  return null;
}

export function V2PageShell({
  title,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { bookings: customers, activeIdx, setActiveIdx, role, setRole } = useV2Store();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [acOpen, setAcOpen] = useState(false);
  const [kbdIdx, setKbdIdx] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, "");
    return customers
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => {
        if (!q) return true;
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
  }, [customers, searchQuery]);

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

  function selectAndOpenCockpit(idx: number) {
    const picked = customers[idx];
    setActiveIdx(idx);
    if (picked) {
      try {
        window.sessionStorage.setItem("yh_cockpit_open_booking", picked.bookingNo);
      } catch {
        // ignore
      }
    }
    setSearchQuery("");
    setAcOpen(false);
    router.push("/");
  }

  return (
    <div className="yh-shell">
      <V2Rail />
      <div className="yh-main">
        <header className="yh-topbar">
          <h1 className="yh-page-title">{title}</h1>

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
                      if (chosen) selectAndOpenCockpit(chosen.idx);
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
                        onClick={() => selectAndOpenCockpit(idx)}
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

            <Link
              href="/cockpit?new=1"
              className="yh-btn-new"
              onClick={() => {
                if (typeof window !== "undefined" && window.location.pathname === "/cockpit") {
                  window.dispatchEvent(new CustomEvent("yh:new-booking"));
                }
              }}
            >
              + New booking
            </Link>

            <FontScaleToggle />

            <Link href="/profile" className="yh-avatar" title="Profile">
              {role.slice(0, 2).toUpperCase()}
            </Link>
          </div>
        </header>

        <main className="yh-page-body">
          {actions && (
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginBottom: 12 }}>
              {actions}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
