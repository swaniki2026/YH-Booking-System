"use client";

import React, { useEffect, useState } from "react";

interface DialogRequest {
  kind: "confirm" | "alert";
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (val: boolean) => void;
}

let dispatchDialog: ((req: DialogRequest) => void) | null = null;

export function uiConfirm(
  message: string,
  opts?: { title?: string; confirmLabel?: string; danger?: boolean }
): Promise<boolean> {
  if (!dispatchDialog) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    dispatchDialog!({
      kind: "confirm",
      title: opts?.title || "Please Confirm",
      message,
      confirmLabel: opts?.confirmLabel || "Confirm",
      danger: opts?.danger ?? true,
      resolve,
    });
  });
}

export function uiAlert(message: string, title = "Notice"): Promise<boolean> {
  if (!dispatchDialog) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    dispatchDialog!({
      kind: "alert",
      title,
      message,
      confirmLabel: "OK",
      danger: false,
      resolve,
    });
  });
}

export function GlobalConfirmHost() {
  const [req, setReq] = useState<DialogRequest | null>(null);

  useEffect(() => {
    dispatchDialog = (r) => setReq(r);
    return () => {
      dispatchDialog = null;
    };
  }, []);

  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        req.resolve(req.kind === "alert");
        setReq(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [req]);

  if (!req) return null;

  const finish = (val: boolean) => {
    const r = req;
    setReq(null);
    r.resolve(val);
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9998,
        background: "rgba(15, 23, 42, 0.48)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) finish(req.kind === "alert");
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          width: "min(440px, calc(100vw - 24px))",
          maxHeight: "calc(100dvh - 24px)",
          background: "#ffffff",
          borderRadius: 14,
          boxShadow: "0 24px 60px rgba(15, 23, 42, 0.28)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            padding: "13px 16px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontWeight: 800,
            fontSize: "calc(14.5px * var(--yh-scale))",
            color: "#0f172a",
          }}
        >
          <span>{req.title}</span>
          <button
            type="button"
            onClick={() => finish(req.kind === "alert")}
            style={{
              width: 28,
              height: 28,
              borderRadius: 7,
              border: "1px solid #cbd5e1",
              background: "#fff",
              cursor: "pointer",
              fontWeight: 800,
              color: "#334155",
            }}
          >
            ✕
          </button>
        </div>
        <div style={{ padding: "16px 18px", fontSize: "calc(13.5px * var(--yh-scale))", color: "#334155", lineHeight: 1.55 }}>
          {req.message}
        </div>
        <div
          style={{
            padding: "10px 16px",
            borderTop: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            justifyContent: "flex-end",
            gap: 8,
          }}
        >
          {req.kind === "confirm" && (
            <button
              type="button"
              onClick={() => finish(false)}
              style={{
                height: 33,
                padding: "0 14px",
                borderRadius: 8,
                border: "1.5px solid #cbd5e1",
                background: "#fff",
                color: "#334155",
                fontSize: "calc(12.5px * var(--yh-scale))",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={() => finish(true)}
            style={{
              height: 33,
              padding: "0 16px",
              borderRadius: 8,
              border: "none",
              background: req.danger ? "#dc2626" : "#c80025",
              color: "#fff",
              fontSize: "calc(12.5px * var(--yh-scale))",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {req.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
