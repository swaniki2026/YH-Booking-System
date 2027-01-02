"use client";

import { useEffect, useRef } from "react";

let seq = 0;
let suppressPopCount = 0;

/**
 * Intercepts the browser / mobile hardware Back button while `active` is true.
 * Pressing Back calls `onBack()` (closing a modal/sheet or stepping back inside
 * a wizard) instead of leaving or closing the entire web app.
 *
 * Uses a suppression counter on programmatic cleanup so rapid modal/step
 * transitions never trigger cascading `popstate` bounces.
 */
export function useBackHandler(active: boolean, onBack: () => void) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active || typeof window === "undefined") return;

    const id = `yh-back-${++seq}`;
    let closedByPop = false;
    let alive = true;

    try {
      window.history.pushState({ ...(window.history.state || {}), __yhBackId: id }, "");
    } catch {
      return;
    }

    const onPop = () => {
      if (!alive) return;
      if (suppressPopCount > 0) {
        suppressPopCount--;
        return;
      }
      closedByPop = true;
      onBackRef.current();
    };

    window.addEventListener("popstate", onPop);
    return () => {
      alive = false;
      window.removeEventListener("popstate", onPop);
      // Only pop our own sentinel entry if we closed via a UI button (not Back)
      // AND our sentinel is still the very top history entry.
      if (!closedByPop && window.history.state?.__yhBackId === id) {
        try {
          suppressPopCount++;
          window.history.back();
          // Safety reset in case browser does not emit popstate
          setTimeout(() => {
            if (suppressPopCount > 0) suppressPopCount--;
          }, 120);
        } catch {
          if (suppressPopCount > 0) suppressPopCount--;
        }
      }
    };
  }, [active]);
}
