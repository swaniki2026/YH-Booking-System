"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type {
  AccessoryMasterEntry,
  BookingRecord,
  BranchEntry,
  ColourMasterEntry,
  FinancierEntry,
  ModelGroupEntry,
  ModelMasterEntry,
  UserRole,
} from "./types";
import {
  INITIAL_ACCESSORY_MASTER,
  INITIAL_BRANCHES,
  INITIAL_COLOURS,
  INITIAL_CUSTOMERS,
  INITIAL_FINANCIERS,
  INITIAL_MODEL_GROUPS,
  MODEL_MASTER,
} from "./model-master";

const BOOKINGS_KEY = "yh_v2_bookings_state_v1";
const MODELS_KEY = "yh_v2_model_master_v3";
const BRANCHES_KEY = "yh_v2_branches_v1";
const FINANCIERS_KEY = "yh_v2_financiers_v1";
const COLOURS_KEY = "yh_v2_colours_v1";
const MODEL_GROUPS_KEY = "yh_v2_model_groups_v1";
const ACCESSORIES_KEY = "yh_v2_accessories_master_v1";
const ROLE_KEY = "yh_v2_role_v1";
const SELECTED_BRANCHES_KEY = "yh_selected_branches_v1";

interface V2StoreContextValue {
  bookings: BookingRecord[];
  filteredBookings: BookingRecord[];
  selectedBranches: string[];
  allowedBranches: string[];
  setSelectedBranches: (next: string[]) => void;
  matchesSelectedBranch: (branch?: string) => boolean;
  models: Record<string, ModelMasterEntry>;
  branches: Record<string, BranchEntry>;
  financiers: Record<string, FinancierEntry>;
  colours: Record<string, ColourMasterEntry>;
  modelGroups: Record<string, ModelGroupEntry>;
  accessoryMaster: Record<string, AccessoryMasterEntry>;
  role: UserRole;
  activeIdx: number;
  setActiveIdx: (idx: number) => void;
  selectBookingByNo: (bookingNo: string) => void;
  setRole: (role: UserRole) => void;
  updateBooking: (idx: number, updater: (prev: BookingRecord) => BookingRecord) => void;
  replaceBookingLocal: (bookingNo: string, updater: (prev: BookingRecord) => BookingRecord) => void;
  addBooking: (record: BookingRecord, opts?: { corporateOverride?: boolean }) => void;
  upsertModel: (entry: ModelMasterEntry, previousCode?: string) => void;
  deleteModel: (code: string) => void;
  upsertBranch: (entry: BranchEntry) => void;
  deleteBranch: (code: string) => void;
  upsertFinancier: (entry: FinancierEntry, previousCode?: string) => void;
  deleteFinancier: (code: string) => void;
  upsertColour: (entry: ColourMasterEntry, previousCode?: string) => void;
  deleteColour: (code: string) => void;
  upsertModelGroup: (entry: ModelGroupEntry, previousCode?: string) => void;
  deleteModelGroup: (code: string) => void;
  upsertAccessoryMaster: (entry: AccessoryMasterEntry, previousId?: string) => void;
  deleteAccessoryMaster: (id: string) => void;
}

const V2StoreContext = createContext<V2StoreContextValue | null>(null);

export function V2StoreProvider({ children }: { children: React.ReactNode }) {
  const [bookings, setBookings] = useState<BookingRecord[]>(INITIAL_CUSTOMERS);
  const [models, setModels] = useState<Record<string, ModelMasterEntry>>(MODEL_MASTER);
  const [branches, setBranches] = useState<Record<string, BranchEntry>>(INITIAL_BRANCHES);
  const [financiers, setFinanciers] = useState<Record<string, FinancierEntry>>(INITIAL_FINANCIERS);
  const [colours, setColours] = useState<Record<string, ColourMasterEntry>>(INITIAL_COLOURS);
  const [modelGroups, setModelGroups] = useState<Record<string, ModelGroupEntry>>(INITIAL_MODEL_GROUPS);
  const [accessoryMaster, setAccessoryMaster] = useState<Record<string, AccessoryMasterEntry>>(INITIAL_ACCESSORY_MASTER);
  const [role, setRoleState] = useState<UserRole>("Manager");
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedBranches, setSelectedBranchesState] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SELECTED_BRANCHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSelectedBranchesState(parsed.filter((s) => typeof s === "string"));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const allowedBranches = useMemo(() => {
    const counts = new Map<string, number>();
    for (const bk of bookings) {
      const key = String(bk.branch || "").trim().toLowerCase();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(
      new Set(
        Object.values(branches)
          .filter((b) => b && b.active !== false && b.name)
          .map((b) => b.name.trim())
      )
    ).sort((a, b) => {
      const diff = (counts.get(b.toLowerCase()) || 0) - (counts.get(a.toLowerCase()) || 0);
      return diff !== 0 ? diff : a.localeCompare(b);
    });
  }, [branches, bookings]);

  function setSelectedBranches(next: string[]) {
    const clean = Array.from(new Set(next.map((s) => s.trim()).filter(Boolean)));
    const normalized =
      allowedBranches.length > 0 && clean.length >= allowedBranches.length ? [] : clean;
    setSelectedBranchesState(normalized);
    try {
      window.localStorage.setItem(SELECTED_BRANCHES_KEY, JSON.stringify(normalized));
    } catch {
      // ignore storage errors
    }
  }

  function matchesSelectedBranch(branch?: string): boolean {
    if (selectedBranches.length === 0) return true;
    const b = String(branch || "").trim().toLowerCase();
    return selectedBranches.some((s) => s.toLowerCase() === b);
  }

  const filteredBookings = useMemo(() => {
    if (selectedBranches.length === 0) return bookings;
    const wanted = new Set(selectedBranches.map((s) => s.toLowerCase()));
    return bookings.filter((b) => wanted.has(String(b.branch || "").trim().toLowerCase()));
  }, [bookings, selectedBranches]);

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
        const savedFin = localStorage.getItem(FINANCIERS_KEY);
        if (!cancelled && savedFin) {
          const parsedFin = JSON.parse(savedFin) as Record<string, FinancierEntry>;
          if (parsedFin && Object.keys(parsedFin).length > 0) {
            const merged = { ...INITIAL_FINANCIERS, ...parsedFin };
            // Ensure renamed canonical financiers always reflect their official "Ltd" names
            if (merged.HDFC && merged.HDFC.name === "HDFC Bank") merged.HDFC = INITIAL_FINANCIERS.HDFC;
            if (merged.HONDA_IDFC && merged.HONDA_IDFC.name === "Honda Finance (IDFC)") merged.HONDA_IDFC = INITIAL_FINANCIERS.HONDA_IDFC;
            if (merged.TATA_CAP && merged.TATA_CAP.name === "Tata Capital") merged.TATA_CAP = INITIAL_FINANCIERS.TATA_CAP;
            setFinanciers(merged);
          }
        }
        const savedCols = localStorage.getItem(COLOURS_KEY);
        if (!cancelled && savedCols) {
          const parsedCols = JSON.parse(savedCols) as Record<string, ColourMasterEntry>;
          if (parsedCols && Object.keys(parsedCols).length > 0) setColours(parsedCols);
        }
        const savedGroups = localStorage.getItem(MODEL_GROUPS_KEY);
        if (!cancelled && savedGroups) {
          const parsedGroups = JSON.parse(savedGroups) as Record<string, ModelGroupEntry>;
          if (parsedGroups && Object.keys(parsedGroups).length > 0) setModelGroups(parsedGroups);
        }
        const savedAcc = localStorage.getItem(ACCESSORIES_KEY);
        if (!cancelled && savedAcc) {
          const parsedAcc = JSON.parse(savedAcc) as Record<string, AccessoryMasterEntry>;
          if (parsedAcc && Object.keys(parsedAcc).length > 0) {
            setAccessoryMaster({ ...INITIAL_ACCESSORY_MASTER, ...parsedAcc });
          }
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

  useEffect(() => {
    try {
      localStorage.setItem(FINANCIERS_KEY, JSON.stringify(financiers));
    } catch {
      // ignore storage write errors
    }
  }, [financiers]);

  useEffect(() => {
    try {
      localStorage.setItem(COLOURS_KEY, JSON.stringify(colours));
    } catch {
      // ignore storage write errors
    }
  }, [colours]);

  useEffect(() => {
    try {
      localStorage.setItem(MODEL_GROUPS_KEY, JSON.stringify(modelGroups));
    } catch {
      // ignore storage write errors
    }
  }, [modelGroups]);

  useEffect(() => {
    try {
      localStorage.setItem(ACCESSORIES_KEY, JSON.stringify(accessoryMaster));
    } catch {
      // ignore storage write errors
    }
  }, [accessoryMaster]);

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

  const saveTimersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingBookingsRef = React.useRef<Map<string, BookingRecord>>(new Map());

  // Flush any pending debounced saves cleanly before tab close/reload
  useEffect(() => {
    const flushAll = () => {
      pendingBookingsRef.current.forEach((record, bNo) => {
        const t = saveTimersRef.current.get(bNo);
        if (t) clearTimeout(t);
        saveTimersRef.current.delete(bNo);
        void fetch("/api/v2/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ booking: record }),
          keepalive: true,
        }).catch(() => {});
      });
      pendingBookingsRef.current.clear();
    };
    window.addEventListener("pagehide", flushAll);
    return () => {
      window.removeEventListener("pagehide", flushAll);
      flushAll();
    };
  }, []);

  function scheduleBookingSave(record: BookingRecord) {
    const key = record.bookingNo;
    pendingBookingsRef.current.set(key, record);
    const prevTimer = saveTimersRef.current.get(key);
    if (prevTimer) clearTimeout(prevTimer);
    saveTimersRef.current.set(
      key,
      setTimeout(() => {
        saveTimersRef.current.delete(key);
        const latest = pendingBookingsRef.current.get(key) ?? record;
        pendingBookingsRef.current.delete(key);
        void fetch("/api/v2/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ booking: latest }),
        }).catch(() => {});
      }, 450)
    );
  }

  function updateBooking(idx: number, updater: (prev: BookingRecord) => BookingRecord) {
    setBookings((prev) =>
      prev.map((b, i) => {
        if (i !== idx) return b;
        const next = updater(b);
        const approvalsChanged = JSON.stringify(b.approvals) !== JSON.stringify(next.approvals);
        const docsChanged = JSON.stringify(b.docs) !== JSON.stringify(next.docs);
        const receiptsChanged = JSON.stringify(b.receipts) !== JSON.stringify(next.receipts);

        if (approvalsChanged && !docsChanged && !receiptsChanged) {
          // Tiny 200-byte PATCH so approvals ALWAYS save immediately (never blocked by 3.6MB doc base64!)
          void fetch("/api/v2/bookings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bookingNo: next.bookingNo, approvals: next.approvals }),
          }).catch(() => {});
        } else if (docsChanged || receiptsChanged) {
          // Immediate save for uploads/deletes so refreshes never miss uploaded docs or receipts
          void fetch("/api/v2/bookings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ booking: next }),
          }).catch(() => {});
        } else {
          // Debounce rapid typing edits (450ms) so typing never spams Supabase
          scheduleBookingSave(next);
        }
        return next;
      })
    );
  }

  function replaceBookingLocal(bookingNo: string, updater: (prev: BookingRecord) => BookingRecord) {
    setBookings((prev) =>
      prev.map((b) => (b.bookingNo === bookingNo ? updater(b) : b))
    );
  }

  function addBooking(record: BookingRecord, opts?: { corporateOverride?: boolean }) {
    setBookings((prev) => [record, ...prev]);
    setActiveIdx(0);
    void fetch("/api/v2/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        booking: record,
        corporateOverride: opts?.corporateOverride ? true : undefined,
      }),
    }).catch(() => {});
  }

  function upsertModel(entry: ModelMasterEntry, previousCode?: string) {
    setModels((prev) => {
      const next = { ...prev };
      if (previousCode && previousCode !== entry.code) {
        delete next[previousCode];
      }
      next[entry.code] = entry;
      return next;
    });
    if (previousCode && previousCode !== entry.code) {
      void fetch(`/api/v2/models?code=${encodeURIComponent(previousCode)}`, {
        method: "DELETE",
      }).catch(() => {});
    }
    void fetch("/api/v2/models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: entry }),
    }).catch(() => {});
  }

  function deleteModel(code: string) {
    setModels((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
    void fetch(`/api/v2/models?code=${encodeURIComponent(code)}`, {
      method: "DELETE",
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

  function deleteBranch(code: string) {
    setBranches((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
    void fetch(`/api/v2/branches?code=${encodeURIComponent(code)}`, {
      method: "DELETE",
    }).catch(() => {});
  }

  function upsertFinancier(entry: FinancierEntry, previousCode?: string) {
    setFinanciers((prev) => {
      const next = { ...prev };
      if (previousCode && previousCode !== entry.code) {
        delete next[previousCode];
      }
      next[entry.code] = entry;
      return next;
    });
  }

  function deleteFinancier(code: string) {
    setFinanciers((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
  }

  function upsertColour(entry: ColourMasterEntry, previousCode?: string) {
    setColours((prev) => {
      const next = { ...prev };
      if (previousCode && previousCode !== entry.code) delete next[previousCode];
      next[entry.code] = entry;
      return next;
    });
  }

  function deleteColour(code: string) {
    setColours((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
  }

  function upsertModelGroup(entry: ModelGroupEntry, previousCode?: string) {
    setModelGroups((prev) => {
      const next = { ...prev };
      if (previousCode && previousCode !== entry.code) delete next[previousCode];
      next[entry.code] = entry;
      return next;
    });
  }

  function deleteModelGroup(code: string) {
    setModelGroups((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
  }

  function upsertAccessoryMaster(entry: AccessoryMasterEntry, previousId?: string) {
    setAccessoryMaster((prev) => {
      const next = { ...prev };
      if (previousId && previousId !== entry.id) delete next[previousId];
      next[entry.id] = entry;
      return next;
    });
  }

  function deleteAccessoryMaster(id: string) {
    setAccessoryMaster((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  return (
    <V2StoreContext.Provider
      value={{
        bookings,
        filteredBookings,
        selectedBranches,
        allowedBranches,
        setSelectedBranches,
        matchesSelectedBranch,
        models,
        branches,
        financiers,
        colours,
        modelGroups,
        accessoryMaster,
        role,
        activeIdx,
        setActiveIdx,
        selectBookingByNo,
        setRole,
        updateBooking,
        replaceBookingLocal,
        addBooking,
        upsertModel,
        deleteModel,
        upsertBranch,
        deleteBranch,
        upsertFinancier,
        deleteFinancier,
        upsertColour,
        deleteColour,
        upsertModelGroup,
        deleteModelGroup,
        upsertAccessoryMaster,
        deleteAccessoryMaster,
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
