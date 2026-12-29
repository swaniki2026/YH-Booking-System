"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { BookingRecord, BranchEntry, ModelMasterEntry, UserRole } from "./types";
import { INITIAL_BRANCHES, INITIAL_CUSTOMERS, MODEL_MASTER } from "./model-master";

const BOOKINGS_KEY = "yh_v2_bookings_state_v1";
const MODELS_KEY = "yh_v2_model_master_v1";
const BRANCHES_KEY = "yh_v2_branches_v1";
const ROLE_KEY = "yh_v2_role_v1";

interface V2StoreContextValue {
  bookings: BookingRecord[];
  models: Record<string, ModelMasterEntry>;
  branches: Record<string, BranchEntry>;
  role: UserRole;
  activeIdx: number;
  setActiveIdx: (idx: number) => void;
  selectBookingByNo: (bookingNo: string) => void;
  setRole: (role: UserRole) => void;
  updateBooking: (idx: number, updater: (prev: BookingRecord) => BookingRecord) => void;
  addBooking: (record: BookingRecord) => void;
  upsertModel: (entry: ModelMasterEntry) => void;
  upsertBranch: (entry: BranchEntry) => void;
}

const V2StoreContext = createContext<V2StoreContextValue | null>(null);

export function V2StoreProvider({ children }: { children: React.ReactNode }) {
  const [bookings, setBookings] = useState<BookingRecord[]>(INITIAL_CUSTOMERS);
  const [models, setModels] = useState<Record<string, ModelMasterEntry>>(MODEL_MASTER);
  const [branches, setBranches] = useState<Record<string, BranchEntry>>(INITIAL_BRANCHES);
  const [role, setRoleState] = useState<UserRole>("Manager");
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const [bRes, mRes, brRes] = await Promise.all([
          fetch("/api/v2/bookings"),
          fetch("/api/v2/models"),
          fetch("/api/v2/branches"),
        ]);
        if (!cancelled && bRes.ok) {
          const bJson = await bRes.json();
          if (bJson.source === "supabase" && Array.isArray(bJson.bookings) && bJson.bookings.length > 0) {
            setBookings(bJson.bookings);
          }
        }
        if (!cancelled && mRes.ok) {
          const mJson = await mRes.json();
          if (mJson.source === "supabase" && mJson.models && Object.keys(mJson.models).length > 0) {
            setModels(mJson.models);
          }
        }
        if (!cancelled && brRes.ok) {
          const brJson = await brRes.json();
          if (brJson.source === "supabase" && brJson.branches && Object.keys(brJson.branches).length > 0) {
            setBranches(brJson.branches);
          }
        }
      } catch {
        // Fallback to localStorage below
      }
      try {
        const savedB = localStorage.getItem(BOOKINGS_KEY);
        if (!cancelled && savedB) {
          const parsed = JSON.parse(savedB) as BookingRecord[];
          if (Array.isArray(parsed) && parsed.length > 0) setBookings((prev) => (prev === INITIAL_CUSTOMERS ? parsed : prev));
        }
        const savedM = localStorage.getItem(MODELS_KEY);
        if (!cancelled && savedM) {
          const parsedM = JSON.parse(savedM) as Record<string, ModelMasterEntry>;
          if (parsedM && Object.keys(parsedM).length > 0) setModels((prev) => (prev === MODEL_MASTER ? parsedM : prev));
        }
        const savedBr = localStorage.getItem(BRANCHES_KEY);
        if (!cancelled && savedBr) {
          const parsedBr = JSON.parse(savedBr) as Record<string, BranchEntry>;
          if (parsedBr && Object.keys(parsedBr).length > 0) setBranches((prev) => (prev === INITIAL_BRANCHES ? parsedBr : prev));
        }
        const savedR = localStorage.getItem(ROLE_KEY) as UserRole | null;
        if (!cancelled && savedR) setRoleState(savedR);
      } catch {
        // ignore storage read errors
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
    } catch {
      // ignore storage write errors
    }
  }, [bookings]);

  useEffect(() => {
    try {
      localStorage.setItem(MODELS_KEY, JSON.stringify(models));
    } catch {
      // ignore storage write errors
    }
  }, [models]);

  useEffect(() => {
    try {
      localStorage.setItem(BRANCHES_KEY, JSON.stringify(branches));
    } catch {
      // ignore storage write errors
    }
  }, [branches]);

  function setRole(next: UserRole) {
    setRoleState(next);
    try {
      localStorage.setItem(ROLE_KEY, next);
    } catch {
      // ignore
    }
  }

  function selectBookingByNo(bookingNo: string) {
    const idx = bookings.findIndex((b) => b.bookingNo.toLowerCase() === bookingNo.toLowerCase());
    if (idx >= 0) setActiveIdx(idx);
  }

  function updateBooking(idx: number, updater: (prev: BookingRecord) => BookingRecord) {
    setBookings((prev) =>
      prev.map((b, i) => {
        if (i !== idx) return b;
        const next = updater(b);
        void fetch("/api/v2/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ booking: next }),
        }).catch(() => {});
        return next;
      })
    );
  }

  function addBooking(record: BookingRecord) {
    setBookings((prev) => [record, ...prev]);
    setActiveIdx(0);
    void fetch("/api/v2/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ booking: record }),
    }).catch(() => {});
  }

  function upsertModel(entry: ModelMasterEntry) {
    setModels((prev) => ({ ...prev, [entry.code]: entry }));
    void fetch("/api/v2/models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: entry }),
    }).catch(() => {});
  }

  function upsertBranch(entry: BranchEntry) {
    setBranches((prev) => ({ ...prev, [entry.code]: entry }));
    void fetch("/api/v2/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ branch: entry }),
    }).catch(() => {});
  }

  return (
    <V2StoreContext.Provider
      value={{
        bookings,
        models,
        branches,
        role,
        activeIdx,
        setActiveIdx,
        selectBookingByNo,
        setRole,
        updateBooking,
        addBooking,
        upsertModel,
        upsertBranch,
      }}
    >
      {children}
    </V2StoreContext.Provider>
  );
}

export function useV2Store() {
  const ctx = useContext(V2StoreContext);
  if (!ctx) throw new Error("useV2Store must be used inside V2StoreProvider");
  return ctx;
}
