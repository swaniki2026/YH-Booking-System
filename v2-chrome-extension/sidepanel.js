const DEFAULT_CRM_URL = "https://yash-honda-booking-v3.vercel.app";

let crmUrl = DEFAULT_CRM_URL;
let bookings = [];
let selectedPayload = null;
let vahanScan = { url: "", slots: [], fillableCount: 0, dsc: {} };
let dscSignerReachable = false;
const docCache = new Map();

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(id)?.classList.add("active");
}

function showToast(screenId, kind, text) {
  const el = document.getElementById(`toast-${screenId}`);
  if (!el) return;
  el.className = `toast show ${kind}`;
  el.textContent = text;
}

function clearToasts() {
  document.querySelectorAll(".toast").forEach((el) => {
    el.className = "toast";
    el.textContent = "";
  });
}

async function bgMessage(payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (res) => resolve(res || { ok: false }));
  });
}

async function activeTabMessage(payload) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return { ok: false, error: "No active browser tab" };
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tab.id, payload, (res) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: "Open a parivahan.gov.in tab to scan/inject." });
      } else {
        resolve(res || { ok: false });
      }
    });
  });
}

async function scanActiveTabAndDsc() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const isParivahan = Boolean(tab?.url && tab.url.includes("parivahan.gov.in"));
  document.getElementById("kpi-vahan").textContent = isParivahan ? "ON" : "OFF";
  document.getElementById("vahan-tab-footer").textContent = isParivahan
    ? "Active Tab: parivahan.gov.in"
    : "Open parivahan.gov.in tab";

  if (isParivahan) {
    const scan = await activeTabMessage({ type: "VAHAN_SCAN" });
    if (scan && Array.isArray(scan.slots)) {
      vahanScan = scan;
      document.getElementById("kpi-slots").textContent = String(scan.slots.length);
    }
  } else {
    vahanScan = { url: "", slots: [], fillableCount: 0, dsc: {} };
    document.getElementById("kpi-slots").textContent = "0";
  }

  const dscProbe = await bgMessage({ type: "CHECK_DSC_SIGNER" });
  dscSignerReachable = Boolean(dscProbe?.reachable);
  renderDscStatus();
}

function renderDscStatus() {
  const badge = document.getElementById("dsc-status-badge");
  if (!badge) return;
  if (vahanScan.dsc?.hasDscWarning) {
    badge.className = "doc-badge err";
    badge.textContent = "DSC Not Detected on Page";
  } else if (vahanScan.dsc?.hasCertOptions || dscSignerReachable) {
    badge.className = "doc-badge ok";
    badge.textContent = "Signer Ready";
  } else {
    badge.className = "doc-badge warn";
    badge.textContent = "Verify Token";
  }
  updateInjectAllState();
}

function updateInjectAllState() {
  const btn = document.getElementById("btn-inject-all");
  const dscChecked = document.getElementById("chk-dsc-ready")?.checked;
  if (!btn || !selectedPayload) return;
  const ready = Boolean(selectedPayload.preflight?.readyForVahan && dscChecked && vahanScan.slots.length > 0);
  btn.disabled = !ready;
}

async function loadQueue(query = "") {
  const url = `${crmUrl}/api/rto/ready${query ? `?q=${encodeURIComponent(query)}` : ""}`;
  const res = await bgMessage({ type: "FETCH_CRM_JSON", url });
  const dot = document.getElementById("crm-dot");
  const lbl = document.getElementById("crm-status-lbl");
  const authBanner = document.getElementById("auth-banner");
  const list = document.getElementById("booking-list");

  if (!res.ok || res.status === 401) {
    dot.className = "live-dot off";
    lbl.textContent = "Sign In";
    document.getElementById("staff-info").textContent = "CRM session required";
    authBanner.style.display = "block";
    list.innerHTML = `<div style="padding:14px;text-align:center;font-size:11px;color:var(--muted);">Sign in to Yash Honda CRM to load bookings.</div>`;
    return;
  }

  authBanner.style.display = "none";
  dot.className = "live-dot";
  lbl.textContent = "CRM Live";
  const user = res.data?.user;
  document.getElementById("staff-info").textContent = user ? `${user.name} · ${user.role}` : "Connected";
  bookings = res.data?.bookings || [];
  document.getElementById("kpi-queue").textContent = String(bookings.length).padStart(2, "0");

  if (bookings.length === 0) {
    list.innerHTML = `<div style="padding:14px;text-align:center;font-size:11px;color:var(--muted);">No matching bookings found.</div>`;
    return;
  }

  list.innerHTML = "";
  for (const b of bookings) {
    const row = document.createElement("div");
    row.className = "row-item";
    row.innerHTML = `
      <div class="ri-left">
        <div class="veh-icon">🛵</div>
        <div>
          <div class="ri-code">${b.booking_number} · STAGE ${b.stage}</div>
          <div class="ri-name">${b.customer_name}${b.customer_surname ? ` ${b.customer_surname}` : ""}</div>
          <div class="ri-sub"><span>${b.model}</span><span class="doc-badge ${b.stage === 5 ? "ok" : "warn"}">${b.stage_label}</span></div>
        </div>
      </div>
      <button class="ri-btn">Select →</button>
    `;
    row.addEventListener("click", () => openBooking(b.id));
    list.appendChild(row);
  }
}

async function prefetchBookingDocs(documents) {
  docCache.clear();
  const tasks = (documents || [])
    .filter((d) => Boolean(d.signedUrl))
    .map(async (d) => {
      const dl = await bgMessage({ type: "FETCH_DOC_BASE64", url: d.signedUrl, mimeType: d.mimeType });
      if (dl.ok && dl.base64) {
        docCache.set(d.id, { base64: dl.base64, mimeType: dl.mimeType });
      }
    });
  await Promise.allSettled(tasks);
}

async function openBooking(bookingId) {
  clearToasts();
  showToast("s1", "info", "Loading booking…");
  try {
    const res = await bgMessage({
      type: "FETCH_CRM_JSON",
      url: `${crmUrl}/api/rto/vahan-payload/${encodeURIComponent(bookingId)}`,
    });
    if (!res.ok || !res.data?.booking) {
      showToast("s1", "err", res.data?.error || res.error || `Could not load booking (HTTP ${res.status ?? 0}).`);
      return;
    }
    selectedPayload = res.data;
    clearToasts();
    renderWorkspace();
    showScreen("s2");
    void prefetchBookingDocs(selectedPayload.documents);
    void scanActiveTabAndDsc().then(() => {
      if (selectedPayload) renderWorkspace();
    });
  } catch (err) {
    showToast("s1", "err", err?.message || "Failed to open booking.");
  }
}

function renderWorkspace() {
  const { booking, documents, preflight } = selectedPayload;
  document.getElementById("ws-booking-no").textContent = booking.booking_number;
  document.getElementById("ws-booking-sub").textContent = `${booking.customer_name} · ${booking.model}`;
  document.getElementById("s3-title").textContent = `${booking.booking_number} · Docs`;
  document.getElementById("s4-title").textContent = `${booking.booking_number} · Finish`;

  // Screen 2: Copyable Fields
  const fields = [
    ["Applicant Name", [booking.customer_name, booking.customer_surname].filter(Boolean).join(" ").toUpperCase()],
    ["Father's Name", (booking.father_name || "—").toUpperCase()],
    ["Mobile Number", booking.customer_mobile || "—"],
    ["Address", [booking.address, booking.city, booking.pincode].filter(Boolean).join(", ") || "—"],
    ["Model / Colour", `${booking.model} · ${booking.colour}`],
    ["Full Chassis Number (VIN)", booking.chassis_number || (booking.chassis_last4 ? `…${booking.chassis_last4}` : "—")],
    ["Financier (HP)", booking.finance_mode === "finance" ? (booking.financier || "Finance") : "Cash"],
  ];

  const fc = document.getElementById("fields-container");
  fc.innerHTML = `<div class="list-head"><span>Booking Fields</span><span class="doc-badge ok">Ready</span></div>`;
  for (const [label, value] of fields) {
    const row = document.createElement("div");
    row.className = "field-row";
    row.innerHTML = `<div><div class="fr-lbl">${label}</div><div class="fr-val">${value}</div></div>`;
    const btn = document.createElement("button");
    btn.className = "copy-btn";
    btn.textContent = "Copy";
    btn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(value);
      btn.textContent = "✓ Copied";
      setTimeout(() => { btn.textContent = "Copy"; }, 1200);
    });
    row.appendChild(btn);
    fc.appendChild(row);
  }

  // Screen 3: 4-Point Pre-Flight Gate
  const pfOverall = document.getElementById("preflight-overall");
  pfOverall.className = `doc-badge ${preflight.readyForVahan ? "ok" : "err"}`;
  pfOverall.textContent = preflight.readyForVahan ? "All Checks Passed" : "Action Needed";

  const pfList = document.getElementById("preflight-list");
  const checks = [
    [
      "1. Mandatory Docs Complete",
      preflight.missingCategories.length === 0,
      preflight.missingCategories.length === 0
        ? `${preflight.presentCount}/${preflight.mandatoryCount} OK`
        : `Missing: ${preflight.missingCategories.join(", ")}`,
    ],
    [
      "2. All Docs Approved",
      preflight.unapprovedCategories.length === 0,
      preflight.unapprovedCategories.length === 0
        ? "Approved"
        : `Pending: ${preflight.unapprovedCategories.join(", ")}`,
    ],
    [
      "3. Parivahan Nomenclature",
      preflight.invalidNameCategories.length === 0,
      preflight.invalidNameCategories.length === 0
        ? "Valid Names"
        : `${preflight.invalidNameCategories.length} Invalid`,
    ],
    [
      "4. Size Threshold (≤ 300 KB)",
      preflight.oversizedCategories.length === 0,
      preflight.oversizedCategories.length === 0
        ? "All ≤ 300 KB"
        : `Oversized: ${preflight.oversizedCategories.join(", ")}`,
    ],
  ];
  pfList.innerHTML = checks
    .map(
      ([lbl, ok, badge]) =>
        `<div class="gate-item"><span>${lbl}</span><span class="doc-badge ${ok ? "ok" : "err"}">${badge}</span></div>`
    )
    .join("");

  // Screen 3: Plain-English STOP / READY Banner + Required Parivahan Docs + Collapsed Optional Docs
  const docBadge = document.getElementById("doc-count-badge");
  docBadge.className = `doc-badge ${preflight.readyForVahan ? "ok" : "err"}`;
  docBadge.textContent = `${preflight.presentCount}/${preflight.mandatoryCount} Ready`;

  const dc = document.getElementById("docs-container");
  dc.innerHTML = "";

  const banner = document.createElement("div");
  if (preflight.readyForVahan) {
    banner.className = "stop-banner ok";
    banner.innerHTML = `
      <div class="stop-title">✅ READY FOR PARIVAHAN</div>
      <div>All ${preflight.mandatoryCount} required documents are uploaded, ≤ 300 KB &amp; verified. You can start auto-filling and uploading!</div>
    `;
  } else {
    const missingList = preflight.missingCategories || [];
    const chips = missingList.map((m) => `<span class="missing-chip">${m}</span>`).join("");
    const acctNote = !preflight.accountsGateApproved ? "<li><strong>Accounts Approval</strong> is still pending.</li>" : "";
    const mgrNote = preflight.requiresManagerOverride ? "<li><strong>Manager Approval</strong> needed for document warning.</li>" : "";
    banner.className = "stop-banner err";
    banner.innerHTML = `
      <div class="stop-title">⛔ CANNOT START ON PARIVAHAN YET</div>
      <div>Upload the missing red documents in the <strong>Desktop CRM</strong> or <strong>Phone QR</strong> first:</div>
      ${acctNote || mgrNote ? `<ul style="margin:4px 0 4px 16px;padding:0;">${acctNote}${mgrNote}</ul>` : ""}
      ${chips ? `<div class="missing-chips">${chips}</div>` : ""}
    `;
  }
  dc.appendChild(banner);

  function buildDocRow(doc) {
    const row = document.createElement("div");
    const stateCls = doc.uploaded ? "state-green" : doc.required ? "state-red" : "state-orange";
    row.className = `doc-row ${stateCls}`;

    let statusBadge = "";
    if (!doc.uploaded) {
      statusBadge = doc.required
        ? `<span class="doc-badge err">MISSING · NEEDED</span>`
        : `<span class="doc-badge warn">OPTIONAL</span>`;
    } else if (!doc.nomenclatureOk) {
      statusBadge = `<span class="doc-badge err" title="${doc.nomenclatureError || ""}">Bad Name</span>`;
    } else if (!doc.vahanOk) {
      statusBadge = `<span class="doc-badge err">${doc.sizeKb} KB &gt; 300</span>`;
    } else {
      statusBadge = `<span class="doc-badge ok">${doc.sizeKb} KB · Ready ✓</span>`;
    }

    row.innerHTML = `
      <div class="dr-top">
        <div>
          <div class="dr-cat">${doc.category}</div>
          <div class="dr-file">${doc.uploaded ? doc.fileName : (doc.required ? "Missing — upload in CRM or Phone QR" : "Optional document")}</div>
        </div>
        ${statusBadge}
      </div>
    `;

    if (doc.uploaded) {
      const bottom = document.createElement("div");
      bottom.className = "dr-bottom";
      const select = document.createElement("select");
      select.className = "slot-select";
      if (vahanScan.slots.length === 0) {
        select.innerHTML = `<option value="-1">Open Parivahan upload page first</option>`;
      } else {
        vahanScan.slots.forEach((s) => {
          const opt = document.createElement("option");
          opt.value = String(s.index);
          opt.textContent = `Slot ${s.index + 1}: ${s.label}`;
          if (s.label.toLowerCase().includes(doc.category.split(" ")[0].toLowerCase())) {
            opt.selected = true;
          }
          select.appendChild(opt);
        });
      }

      const injectBtn = document.createElement("button");
      injectBtn.className = "inject-btn";
      injectBtn.textContent = "Inject →";
      injectBtn.disabled = !preflight.readyForVahan || !doc.signedUrl || vahanScan.slots.length === 0;
      injectBtn.addEventListener("click", async () => {
        const slotIndex = Number(select.value);
        if (slotIndex < 0) return;
        injectBtn.disabled = true;
        injectBtn.textContent = "…";
        let cached = docCache.get(doc.id);
        if (!cached) {
          const dl = await bgMessage({ type: "FETCH_DOC_BASE64", url: doc.signedUrl, mimeType: doc.mimeType });
          if (!dl.ok) {
            injectBtn.disabled = false;
            injectBtn.textContent = "Inject →";
            showToast("s3", "err", dl.error || "Download failed");
            return;
          }
          cached = { base64: dl.base64, mimeType: dl.mimeType };
          docCache.set(doc.id, cached);
        }
        const inj = await activeTabMessage({
          type: "VAHAN_INJECT_FILE",
          slotIndex,
          base64: cached.base64,
          fileName: doc.fileName,
          mimeType: cached.mimeType,
        });
        if (inj.ok) {
          injectBtn.className = "inject-btn done";
          injectBtn.textContent = "✓ Injected";
          showToast("s3", "ok", `Injected ${doc.fileName}`);
        } else {
          injectBtn.disabled = false;
          injectBtn.textContent = "Inject →";
          showToast("s3", "err", inj.error || "Injection failed");
        }
      });

      bottom.appendChild(select);
      bottom.appendChild(injectBtn);
      row.appendChild(bottom);
    }
    return row;
  }

  const requiredDocs = documents.filter((d) => d.required).sort((a, b) => Number(a.uploaded) - Number(b.uploaded));
  const optionalDocs = documents.filter((d) => !d.required);

  for (const doc of requiredDocs) {
    dc.appendChild(buildDocRow(doc));
  }

  if (optionalDocs.length > 0) {
    const details = document.createElement("details");
    details.style.cssText = "margin-top:8px; border:1px solid #cbd5e1; border-radius:10px; background:#f8fafc; padding:6px 8px;";
    const summary = document.createElement("summary");
    summary.style.cssText = "font-size:11.5px; font-weight:700; color:#475569; cursor:pointer; user-select:none;";
    summary.textContent = `Optional / Other Documents (${optionalDocs.length}) — click to expand`;
    details.appendChild(summary);
    const wrap = document.createElement("div");
    wrap.style.marginTop = "8px";
    for (const doc of optionalDocs) {
      wrap.appendChild(buildDocRow(doc));
    }
    details.appendChild(wrap);
    dc.appendChild(details);
  }

  // Screen 4 prefill passing no
  document.getElementById("input-passing-no").value = booking.rto_passing_number || "";
  document.getElementById("input-passing-date").value = new Date().toISOString().slice(0, 10);
  updateInjectAllState();
}

document.addEventListener("DOMContentLoaded", async () => {
  const stored = await chrome.storage.local.get(["crmUrl"]);
  if (stored?.crmUrl) crmUrl = stored.crmUrl;
  document.getElementById("input-crm-url").value = crmUrl;

  document.getElementById("btn-open-settings").addEventListener("click", () => showScreen("s5"));
  document.querySelectorAll(".btn-back-queue").forEach((b) => b.addEventListener("click", () => showScreen("s1")));
  document.querySelectorAll(".sub-tab").forEach((t) =>
    t.addEventListener("click", () => showScreen(t.getAttribute("data-screen")))
  );

  document.getElementById("btn-crm-login").addEventListener("click", () => chrome.tabs.create({ url: `${crmUrl}/login` }));
  document.getElementById("btn-settings-login").addEventListener("click", () => chrome.tabs.create({ url: `${crmUrl}/login` }));
  document.getElementById("btn-refresh-queue").addEventListener("click", () => loadQueue());
  document.getElementById("btn-reload-list").addEventListener("click", () => loadQueue(document.getElementById("queue-search").value));

  let searchTimer = null;
  document.getElementById("queue-search").addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadQueue(e.target.value), 220);
  });

  document.getElementById("chk-dsc-ready").addEventListener("change", updateInjectAllState);

  document.getElementById("btn-scan-slots").addEventListener("click", async () => {
    await scanActiveTabAndDsc();
    if (selectedPayload) renderWorkspace();
  });

  document.getElementById("btn-autofill").addEventListener("click", async () => {
    if (!selectedPayload) return;
    const res = await activeTabMessage({ type: "VAHAN_AUTOFILL", booking: selectedPayload.booking });
    if (res.ok) showToast("s2", "ok", `Auto-filled ${res.filled} Vahan field(s).`);
    else showToast("s2", "err", res.error || "Open a Parivahan tab first.");
  });

  document.getElementById("btn-inject-all").addEventListener("click", async () => {
    const buttons = Array.from(document.querySelectorAll("#docs-container .inject-btn:not(.done)"));
    for (const b of buttons) {
      if (!b.disabled) b.click();
    }
  });

  document.getElementById("btn-save-passing").addEventListener("click", async () => {
    if (!selectedPayload) return;
    const passing_number = document.getElementById("input-passing-no").value.trim();
    const passing_date = document.getElementById("input-passing-date").value;
    if (!passing_number) {
      showToast("s4", "err", "Enter the RTO Passing / Application No.");
      return;
    }
    const res = await bgMessage({
      type: "POST_CRM_JSON",
      url: `${crmUrl}/api/rto/complete/${encodeURIComponent(selectedPayload.booking.id)}`,
      body: { passing_number, passing_date },
    });
    if (res.ok) showToast("s4", "ok", `Saved ${passing_number} to Yash Honda CRM.`);
    else showToast("s4", "err", res.data?.error || "Failed to save passing number.");
  });

  document.getElementById("btn-save-settings").addEventListener("click", async () => {
    const nextUrl = document.getElementById("input-crm-url").value.trim().replace(/\/+$/, "");
    if (!nextUrl) return;
    crmUrl = nextUrl;
    await chrome.storage.local.set({ crmUrl });
    showToast("s5", "info", "Testing connection…");
    await loadQueue();
    showToast("s5", "ok", "Settings saved.");
  });

  await Promise.all([scanActiveTabAndDsc(), loadQueue()]);
});
