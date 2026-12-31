"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { UserRole } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";
import { uiAlert } from "./ConfirmDialog";

const FS_KEY = "yh_font_scale_v1";
type FontScale = "s" | "m" | "l";

const RAIL_ITEMS = [
  {
    href: "/home",
    label: "Home",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    href: "/",
    label: "Cockpit",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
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
        const active = item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`yh-rail-link${active ? " active" : ""}`}
            onClick={() => {
              if (item.href === "/") {
                try {
                  window.sessionStorage.removeItem("yh_cockpit_open_booking");
                } catch {
                  // ignore storage errors
                }
                if (pathname === "/") {
                  window.history.replaceState(null, "", "/");
                  window.dispatchEvent(new CustomEvent("yh:cockpit-reset"));
                }
              }
            }}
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
        <Link className="yh-rail-link" href="/login">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
          </svg>
          Switch
        </Link>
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
                          fontSize: 12.5,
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
                        <span style={{ color: "#64748b", fontSize: 11.5 }}>{c.bookingNo}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Link href="/bookings/new" className="yh-btn-new">
              + New booking
            </Link>

            <select
              className="yh-role-sel"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              aria-label="Switch Role"
            >
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Accounts">Accounts</option>
              <option value="Staff">Staff</option>
            </select>

            <span className="yh-ext-pill">
              <span className="yh-dot-g" /> Vahan ext. connected
            </span>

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
