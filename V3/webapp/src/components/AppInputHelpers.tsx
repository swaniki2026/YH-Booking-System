"use client";

import { useEffect } from "react";

/**
 * Global UX helper:
 * Whenever a user clicks or tabs into any input whose current value is "0" (or "0.00"),
 * automatically highlight it so typing immediately overwrites the zero instead of
 * leaving a stuck "0" (e.g. "0500").
 */
export function AppInputHelpers() {
  useEffect(() => {
    function isZeroInput(el: EventTarget | null): el is HTMLInputElement {
      if (!(el instanceof HTMLInputElement)) return false;
      const t = (el.type || "text").toLowerCase();
      if (t !== "number" && t !== "text" && t !== "tel") return false;
      if (el.readOnly || el.disabled) return false;
      const v = el.value.trim();
      return v === "0" || v === "0.0" || v === "0.00";
    }

    function selectZero(el: HTMLInputElement) {
      requestAnimationFrame(() => {
        try {
          if (document.activeElement === el && isZeroInput(el)) {
            el.select();
          }
        } catch {
          // ignore inputs that do not support selection (some browsers on type=number)
        }
      });
    }

    const onFocusIn = (e: FocusEvent) => {
      if (isZeroInput(e.target)) selectZero(e.target);
    };
    const onMouseUp = (e: MouseEvent) => {
      if (isZeroInput(e.target)) selectZero(e.target);
    };

    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("mouseup", onMouseUp, true);
    return () => {
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("mouseup", onMouseUp, true);
    };
  }, []);

  return null;
}
