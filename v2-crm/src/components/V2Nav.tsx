"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import type { UserRole } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";

const NAV_ITEMS = [
  { href: "/", label: "Cockpit" },
  { href: "/home", label: "Home" },
  { href: "/queue", label: "Work Queue" },
  { href: "/bookings", label: "Bookings" },
  { href: "/bookings/new", label: "+ New Booking" },
  { href: "/reports", label: "Reports" },
  { href: "/admin", label: "Admin" },
  { href: "/profile", label: "Profile" },
];

export function V2SubNav() {
  const pathname = usePathname();
  return (
    <nav className="v2-subnav" aria-label="V2 Primary Navigation">
      <div className="v2-subnav-links">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link key={item.href} href={item.href} className={`v2-nav-pill ${active ? "active" : ""}`}>
              {item.label}
            </Link>
          );
        })}
      </div>
      <Link href="/login" className="v2-nav-pill">
        Switch Account
      </Link>
    </nav>
  );
}

export function V2PageShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { role, setRole } = useV2Store();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark">H</div>
          <div className="brand-title">YH Booking system</div>
        </div>
        <div className="topbar-right">
          <select
            className="role-select"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            title="Active User Role"
          >
            <option value="Manager">Role: Manager</option>
            <option value="Accounts">Role: Accounts</option>
            <option value="Admin">Role: Admin</option>
            <option value="Staff">Role: Staff</option>
          </select>
          <Link href="/" className="btn-top" style={{ textDecoration: "none" }}>
            Open Cockpit
          </Link>
        </div>
      </header>
      <V2SubNav />
      <main className="v2-page-body">
        <div className="v2-page-head">
          <div>
            <h1 className="v2-page-h1">{title}</h1>
            {subtitle && <p className="v2-page-sub">{subtitle}</p>}
          </div>
          {actions && <div style={{ display: "flex", gap: 8, alignItems: "center" }}>{actions}</div>}
        </div>
        {children}
      </main>
    </div>
  );
}
