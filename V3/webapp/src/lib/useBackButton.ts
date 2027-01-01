"use client";

import { useEffect, useRef } from "react";

let seq = 0;

/**
 * Intercepts the browser / mobile hardware Back button while `active` is true.
 * Pressing Back calls `onBack()` (closing a modal/sheet or stepping back inside
 * a wizard) instead of leaving or closing the entire web app.
 */
export function useBackHandler(active: boolean, onBack: () => void) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active || typeof window === "undefined") return;

    const id = `yh-back-${++seq}`;
    let closedByPop = false;

    try {
      window.history.pushState({ ...(window.history.state || {}), __yhBackId: id }, "");
    } catch {
      return;
    }

    const onPop = () => {
      // Only handle if we were the top sentinel being popped
      closedByPop = true;
      onBackRef.current();
    };

    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // If closed via UI button (not Back), clean up our sentinel entry safely
      if (!closedByPop && window.history.state?.__yhBackId === id) {
        try {
          window.history.back();
        } catch {
          // ignore
        }
      }
    };
  }, [active]);
}
