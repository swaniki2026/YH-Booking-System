"use client";

import React, { useEffect, useState } from "react";

/**
 * Global automatic activity indicator across the entire Webapp & Mobile Assist (/capture).
 * Whenever any API request (/api/*) is in flight:
 * - Shows a sleek 3px animated crimson progress bar at the very top of the viewport.
 * - Sets the mouse cursor to `progress` so users immediately know work is happening.
 */
export function GlobalActivityBar() {
  const [activeCount, setActiveCount] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as typeof window & { __yhFetchPatched?: boolean };
    if (w.__yhFetchPatched) return;
    w.__yhFetchPatched = true;

    const origFetch = window.fetch.bind(window);
    let inFlight = 0;

    const notify = (count: number) => {
      window.dispatchEvent(new CustomEvent("yh:net-activity", { detail: count }));
      if (count > 0) {
        document.body.style.cursor = "progress";
      } else {
        document.body.style.cursor = "";
      }
    };

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;

      const isTrackedApi = url.includes("/api/") && !url.includes("silent=1");
      if (!isTrackedApi) {
        return origFetch(input, init);
      }

      inFlight += 1;
      notify(inFlight);
      try {
        return await origFetch(input, init);
      } finally {
        inFlight = Math.max(0, inFlight - 1);
        notify(inFlight);
      }
    };
  }, []);

  useEffect(() => {
    const onActivity = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      setActiveCount(typeof detail === "number" ? detail : 0);
    };
    window.addEventListener("yh:net-activity", onActivity);
    return () => window.removeEventListener("yh:net-activity", onActivity);
  }, []);

  if (activeCount <= 0) return null;

  return (
    <div className="yh-global-bar" aria-live="polite" aria-label="Loading">
      <div className="yh-global-bar-inner" />
    </div>
  );
}
