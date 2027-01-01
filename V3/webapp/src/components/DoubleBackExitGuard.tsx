"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const ROOT_PATHS = new Set(["/", "/home", "/capture"]);

/**
 * Prevents accidental app/tab closure when pressing Back at the very top of
 * the app (Home / Mobile Home). Pressing Back once shows a subtle toast;
 * pressing Back again within 2 seconds lets the browser exit normally.
 */
export function DoubleBackExitGuard() {
  const pathname = usePathname() || "/";
  const [showToast, setShowToast] = useState(false);
  const lastBackRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!ROOT_PATHS.has(pathname) || typeof window === "undefined") return;

    const guardState = { __yhExitGuard: true, path: pathname };
    if (!window.history.state?.__yhExitGuard) {
      try {
        window.history.pushState(guardState, "");
      } catch {
        // ignore
      }
    }

    const onPop = () => {
      if (!ROOT_PATHS.has(window.location.pathname || "/")) return;
      const now = Date.now();
      if (now - lastBackRef.current < 2000) {
        // Second Back within 2s -> allow leaving the app
        setShowToast(false);
        return;
      }
      lastBackRef.current = now;
      setShowToast(true);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setShowToast(false), 2000);
      try {
        window.history.pushState(guardState, "");
      } catch {
        // ignore
      }
    };

    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [pathname]);

  if (!showToast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        left: "50%",
        bottom: 24,
        transform: "translateX(-50%)",
        zIndex: 9999,
        padding: "9px 16px",
        borderRadius: 99,
        background: "rgba(15, 23, 42, 0.92)",
        color: "#ffffff",
        fontFamily: "var(--yh-font)",
        fontSize: "calc(12.5px * var(--yh-scale))",
        fontWeight: 500,
        boxShadow: "0 10px 26px rgba(15, 23, 42, 0.28)",
        whiteSpace: "nowrap",
        pointerEvents: "none",
      }}
    >
      Press Back again to exit Yash Honda
    </div>
  );
}
