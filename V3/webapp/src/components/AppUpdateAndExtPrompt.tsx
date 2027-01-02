"use client";

import React, { useEffect, useState } from "react";

function cmpSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

function getCurrentUserKey(): string {
  try {
    return (
      window.localStorage.getItem("yh_v2_logged_in_user_v1") ||
      window.localStorage.getItem("yh_v2_active_role_v1") ||
      "staff"
    )
      .trim()
      .toLowerCase();
  } catch {
    return "staff";
  }
}

export function AppUpdateAndExtPrompt() {
  const [loadedAppVer, setLoadedAppVer] = useState<string | null>(null);
  const [latestAppVer, setLatestAppVer] = useState<string | null>(null);
  const [appUpdateAvailable, setAppUpdateAvailable] = useState(false);
  const [appModalDismissed, setAppModalDismissed] = useState(false);

  const [extInstalledVer, setExtInstalledVer] = useState<string | null>(null);
  const [extLatestVer, setExtLatestVer] = useState<string | null>(null);
  const [extDownloadUrl, setExtDownloadUrl] = useState("/downloads/swaniki-rto.xpi");
  const [extModalDismissed, setExtModalDismissed] = useState(false);
  const [extOpening, setExtOpening] = useState(false);

  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register minimal Service Worker for Web Push & silently re-sync subscription if VAPID key changed
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(async (reg) => {
          try {
            if (!("Notification" in window) || Notification.permission !== "granted" || !reg.pushManager) return;
            const cfgRes = await fetch("/api/v2/push/subscribe?silent=1", { cache: "no-store" });
            if (!cfgRes.ok) return;
            const cfg = (await cfgRes.json()) as { vapidPublicKey?: string };
            const liveKey = (cfg.vapidPublicKey || "").trim();
            if (!liveKey) return;
            const syncedKey = window.localStorage.getItem("yh_vapid_key_synced_v1") || "";
            const existingSub = await reg.pushManager.getSubscription();
            if (existingSub && syncedKey === liveKey) return;

            // Unsubscribe stale subscription created under old VAPID key (if any)
            if (existingSub && syncedKey !== liveKey) {
              try {
                await existingSub.unsubscribe();
              } catch {
                // ignore
              }
            }

            const pad = "=".repeat((4 - (liveKey.length % 4)) % 4);
            const b64 = (liveKey + pad).replace(/-/g, "+").replace(/_/g, "/");
            const raw = window.atob(b64);
            const keyBytes = new Uint8Array(raw.length);
            for (let i = 0; i < raw.length; i++) keyBytes[i] = raw.charCodeAt(i);

            const freshSub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: keyBytes,
            });
            await fetch("/api/v2/push/subscribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userKey: getCurrentUserKey(),
                subscription: freshSub.toJSON(),
              }),
            });
            window.localStorage.setItem("yh_vapid_key_synced_v1", liveKey);
          } catch {
            // silent background sync
          }
        })
        .catch(() => {});
    }

    // Show gentle Push Notifications opt-in once if supported & not yet decided
    try {
      const dismissed = window.localStorage.getItem("yh_push_prompt_dismissed_v1");
      if (
        "Notification" in window &&
        Notification.permission === "default" &&
        !dismissed
      ) {
        const t = setTimeout(() => setShowPushPrompt(true), 2500);
        return () => clearTimeout(t);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let initialVer: string | null = loadedAppVer;

    async function checkVersion() {
      try {
        const res = await fetch("/api/v2/version?silent=1", { cache: "no-store" });
        if (!res.ok) return;
        const d = (await res.json()) as {
          appVersion?: string;
          latestExtVersion?: string;
          extDownloadUrl?: string;
        };
        if (d.appVersion) {
          if (!initialVer) {
            initialVer = d.appVersion;
            setLoadedAppVer(d.appVersion);
          } else if (d.appVersion !== initialVer) {
            setLatestAppVer(d.appVersion);
            setAppUpdateAvailable(true);
          }
        }
        // Check installed extension version (desktop only — extension sets data-yh-ext-version)
        const isMobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent);
        if (!isMobile && d.latestExtVersion) {
          const domVer = document.documentElement.getAttribute("data-yh-ext-version");
          if (domVer && cmpSemver(domVer, d.latestExtVersion) < 0) {
            setExtInstalledVer(domVer);
            setExtLatestVer(d.latestExtVersion);
            if (d.extDownloadUrl) setExtDownloadUrl(d.extDownloadUrl);
          }
        }
      } catch {
        // ignore offline check failures
      }
    }

    void checkVersion();
    const timer = setInterval(() => void checkVersion(), 180000);
    const onFocus = () => void checkVersion();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void checkVersion();
    });
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadedAppVer]);

  async function handleUpdateNow() {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  }

  async function handleEnablePush() {
    setEnablingPush(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        let sub: PushSubscription | null = null;
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.ready;
          const pubRes = await fetch("/api/v2/push/subscribe?silent=1").catch(() => null);
          const pubData = pubRes?.ok
            ? ((await pubRes.json().catch(() => ({}))) as { vapidPublicKey?: string })
            : {};
          if (pubData.vapidPublicKey) {
            const raw = atob(pubData.vapidPublicKey.replace(/-/g, "+").replace(/_/g, "/"));
            const key = Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
            sub = await reg.pushManager
              .subscribe({ userVisibleOnly: true, applicationServerKey: key })
              .catch(() => null);
          }
        }
        await fetch("/api/v2/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userKey: getCurrentUserKey(),
            subscription: sub ? sub.toJSON() : null,
            device: /android|iphone|ipad|ipod/i.test(navigator.userAgent) ? "BS Mobile" : "BS Desk",
          }),
        }).catch(() => {});
      }
      try {
        window.localStorage.setItem("yh_push_prompt_dismissed_v1", "1");
      } catch {
        // ignore
      }
    } finally {
      setEnablingPush(false);
      setShowPushPrompt(false);
    }
  }

  const showExtBar = Boolean(extInstalledVer && extLatestVer && extModalDismissed);
  const showAppBar = appUpdateAvailable && appModalDismissed;

  return (
    <>
      {/* Persistent Slim Top Bar: App Update */}
      {showAppBar && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 9990,
            background: "#0f172a",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "6px 14px",
            fontSize: "calc(12px * var(--yh-scale))",
            fontWeight: 600,
            fontFamily: "var(--yh-font, system-ui, sans-serif)",
          }}
        >
          <span>New version available — save your work and update to get the latest fixes.</span>
          <button
            type="button"
            onClick={() => void handleUpdateNow()}
            style={{
              background: "#c80025",
              color: "#fff",
              border: "none",
              borderRadius: 7,
              padding: "4px 11px",
              fontSize: "calc(11.5px * var(--yh-scale))",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Update Now
          </button>
        </div>
      )}

      {/* Persistent Slim Top Bar: Extension Update */}
      {showExtBar && (
        <div
          style={{
            position: "fixed",
            top: showAppBar ? 34 : 0,
            left: 0,
            right: 0,
            zIndex: 9989,
            background: "#fffbeb",
            color: "#92400e",
            borderBottom: "1px solid #fde68a",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "6px 14px",
            fontSize: "calc(12px * var(--yh-scale))",
            fontWeight: 600,
            fontFamily: "var(--yh-font, system-ui, sans-serif)",
          }}
        >
          <span>
            BS Extn update available: You have <strong>v{extInstalledVer}</strong> → Latest is{" "}
            <strong>v{extLatestVer}</strong>.
          </span>
          <a
            href={extDownloadUrl}
            style={{
              background: "#b45309",
              color: "#fff",
              borderRadius: 7,
              padding: "4px 11px",
              fontSize: "calc(11.5px * var(--yh-scale))",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            Update Extension
          </a>
        </div>
      )}

      {/* Popup: App Update Available */}
      {appUpdateAvailable && !appModalDismissed && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9995,
            background: "rgba(15,23,42,0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 380,
              background: "#fff",
              borderRadius: 16,
              overflow: "hidden",
              boxShadow: "0 20px 44px rgba(15,23,42,0.24)",
              fontFamily: "var(--yh-font, system-ui, sans-serif)",
            }}
          >
            <div style={{ padding: "14px 16px", background: "linear-gradient(135deg,#0f172a,#1e293b)", color: "#fff", display: "flex", alignItems: "center", gap: 11 }}>
              <img src="/icons/bs-desk-192.png" alt="BS" width={36} height={36} style={{ borderRadius: 9 }} />
              <div>
                <div style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 700 }}>New Update Available</div>
                <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", opacity: 0.85 }}>BS Desk / BS Mobile · Ready to install</div>
              </div>
            </div>
            <div style={{ padding: 16, fontSize: "calc(13px * var(--yh-scale))", color: "#334155", lineHeight: 1.5 }}>
              A newer version of the Yash Honda Booking System is live ({latestAppVer ? `build ${latestAppVer.slice(-6)}` : "latest"}). Click <strong>Update Now</strong> to refresh safely.
            </div>
            <div style={{ padding: "0 16px 16px", display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={() => setAppModalDismissed(true)}
                style={{ flex: 1, height: 38, borderRadius: 9, border: "1px solid #e2e8f0", background: "#f1f5f9", color: "#334155", fontWeight: 700, cursor: "pointer" }}
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => void handleUpdateNow()}
                style={{ flex: 1, height: 38, borderRadius: 9, border: "none", background: "#c80025", color: "#fff", fontWeight: 700, cursor: "pointer" }}
              >
                ↻ Update Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup: Extension Update Available (Desktop) */}
      {extInstalledVer && extLatestVer && !extModalDismissed && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9994,
            background: "rgba(15,23,42,0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 380,
              background: "#fff",
              borderRadius: 16,
              overflow: "hidden",
              boxShadow: "0 20px 44px rgba(15,23,42,0.24)",
              fontFamily: "var(--yh-font, system-ui, sans-serif)",
            }}
          >
            <div style={{ padding: "14px 16px", background: "linear-gradient(135deg,#1d4ed8,#1e3a8a)", color: "#fff", display: "flex", alignItems: "center", gap: 11 }}>
              <img src="/icons/bs-ext-512.png" alt="BS Extn" width={36} height={36} style={{ borderRadius: 9 }} />
              <div>
                <div style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 700 }}>Extension Update Available</div>
                <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", opacity: 0.9 }}>BS Extn · PariVahan RTO Assistant</div>
              </div>
            </div>
            <div style={{ padding: 16, fontSize: "calc(13px * var(--yh-scale))", color: "#334155", lineHeight: 1.5 }}>
              Your Firefox extension is out of date.
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 12 }}>
                <span style={{ padding: "4px 10px", borderRadius: 8, fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, background: "#fee2e2", color: "#991b1b" }}>
                  Installed: v{extInstalledVer}
                </span>
                <span style={{ color: "#64748b", fontWeight: 700 }}>→</span>
                <span style={{ padding: "4px 10px", borderRadius: 8, fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, background: "#dcfce7", color: "#166534" }}>
                  Latest: v{extLatestVer}
                </span>
              </div>
            </div>
            <div style={{ padding: "0 16px 16px", display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={() => setExtModalDismissed(true)}
                style={{ flex: 1, height: 38, borderRadius: 9, border: "1px solid #e2e8f0", background: "#f1f5f9", color: "#334155", fontWeight: 700, cursor: "pointer" }}
              >
                Remind me later
              </button>
              <a
                href={`${extDownloadUrl}${extDownloadUrl.includes("?") ? "&" : "?"}v=${encodeURIComponent(extLatestVer)}`}
                onClick={() => {
                  setExtOpening(true);
                  document.documentElement.classList.add("yh-busy");
                  setTimeout(() => {
                    document.documentElement.classList.remove("yh-busy");
                    setExtOpening(false);
                    setExtModalDismissed(true);
                  }, 1800);
                }}
                style={{
                  flex: 1,
                  height: 38,
                  borderRadius: 9,
                  background: extOpening ? "#1e3a8a" : "#1d4ed8",
                  color: "#fff",
                  fontWeight: 600,
                  textDecoration: "none",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "calc(13px * var(--yh-scale))",
                  cursor: extOpening ? "progress" : "pointer",
                }}
              >
                {extOpening ? "Opening installer…" : "Update Extension"}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Popup: One-Time Push Notifications Opt-In */}
      {showPushPrompt && !appUpdateAvailable && !(extInstalledVer && !extModalDismissed) && (
        <div
          style={{
            position: "fixed",
            right: 16,
            bottom: 16,
            zIndex: 9980,
            width: 320,
            maxWidth: "calc(100vw - 32px)",
            background: "#fff",
            borderRadius: 14,
            border: "1px solid #e2e8f0",
            boxShadow: "0 14px 36px rgba(15,23,42,0.18)",
            overflow: "hidden",
            fontFamily: "var(--yh-font, system-ui, sans-serif)",
          }}
        >
          <div style={{ padding: "11px 14px", background: "#c80025", color: "#fff", fontSize: "calc(13.5px * var(--yh-scale))", fontWeight: 700 }}>
            Turn On Booking Alerts
          </div>
          <div style={{ padding: "10px 14px", fontSize: "calc(12px * var(--yh-scale))", color: "#475569", lineHeight: 1.45 }}>
            Get instant alerts <strong>only for bookings you created</strong> (KYC uploads, AI flags, Accounts OK, and HSRP arrival).
          </div>
          <div style={{ padding: "0 14px 12px", display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.setItem("yh_push_prompt_dismissed_v1", "1");
                } catch {
                  // ignore
                }
                setShowPushPrompt(false);
              }}
              style={{ flex: 1, height: 32, borderRadius: 8, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#334155", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 600, cursor: "pointer" }}
            >
              Not Now
            </button>
            <button
              type="button"
              disabled={enablingPush}
              onClick={() => void handleEnablePush()}
              style={{ flex: 1, height: 32, borderRadius: 8, border: "none", background: "#166534", color: "#fff", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, cursor: "pointer" }}
            >
              {enablingPush ? "Enabling…" : "Enable"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
