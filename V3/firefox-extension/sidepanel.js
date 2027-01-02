const DEFAULT_CRM_URL = "https://yhbs.swaniki.com";

function normalizeCrmUrl(raw) {
  let u = String(raw || "").trim().replace(/\/+$/, "");
  if (!u) return DEFAULT_CRM_URL;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return DEFAULT_CRM_URL;
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return DEFAULT_CRM_URL;
  }
}

function uint8ToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Wrap a JPEG byte array inside a clean, valid single-page PDF 1.4 (DCTDecode) for Parivahan
function wrapJpegBytesInPdf(jpegBytes, width, height) {
  const enc = new TextEncoder();
  const maxDim = 595; // A4 width in pt
  const scale = width > height ? maxDim / width : maxDim / height;
  const wPt = Math.max(100, Math.round(width * scale));
  const hPt = Math.max(100, Math.round(height * scale));
  const streamPrefix = enc.encode(
    `1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n` +
    `2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n` +
    `3 0 obj<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 ${wPt} ${hPt}] /Contents 5 0 R >>endobj\n` +
    `4 0 obj<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  const streamSuffix = enc.encode(
    `\nendstream\nendobj\n` +
    `5 0 obj<< /Length ${String(`q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q`).length} >>\nstream\nq ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q\nendstream\nendobj\n` +
    `trailer<< /Root 1 0 R >>\n%%EOF\n`
  );
  const pdf = new Uint8Array(streamPrefix.length + jpegBytes.length + streamSuffix.length);
  pdf.set(streamPrefix, 0);
  pdf.set(jpegBytes, streamPrefix.length);
  pdf.set(streamSuffix, streamPrefix.length + jpegBytes.length);
  return pdf;
}

async function ensurePdfForParivahan(fileName, cached) {
  const isPdf = (cached.mimeType || "").toLowerCase().includes("pdf") || /\.pdf$/i.test(fileName || "");
  if (isPdf) return { fileName, base64: cached.base64, mimeType: "application/pdf" };

  // Convert JPEG/PNG into a clean PDF so Parivahan never shows "Only PDF are allowed!!!"
  const dataUrl = `data:${cached.mimeType || "image/jpeg"};base64,${cached.base64}`;
  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = dataUrl;
  });
  const maxPx = 1280;
  const ratio = Math.min(1, maxPx / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 800) * ratio));
  const h = Math.max(1, Math.round((img.naturalHeight || 600) * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.78);
  const jpegB64 = jpegDataUrl.split(",", 2)[1];
  const pdfBytes = wrapJpegBytesInPdf(base64ToBytes(jpegB64), w, h);
  const pdfName = String(fileName || "document.pdf").replace(/\.(jpe?g|png|webp)$/i, "") + ".pdf";
  return { fileName: pdfName, base64: uint8ToBase64(pdfBytes), mimeType: "application/pdf" };
}

let crmUrl = DEFAULT_CRM_URL;
let bookings = [];
let selectedPayload = null;
let latestOpenReqId = 0;
let vahanScan = { url: "", slots: [], fillableCount: 0, dsc: {} };
let dscSignerReachable = false;
const docCache = new Map();
const payloadCache = new Map();

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(id)?.classList.add("active");
}

function humanizeError(raw, context = "") {
  const s = String(raw || "").trim();
  const low = s.toLowerCase();
  if (!s) return `Something went wrong${context ? ` (${context})` : ""}. Fix: Refresh the Parivahan tab & click Scan Vahan Slots, then try again.`;
  if (low.includes("receiving end does not exist") || low.includes("could not establish connection")) {
    return "Extension is not connected to this tab yet. Fix: Refresh the Parivahan tab (F5), wait for it to load, then try again.";
  }
  if (low.includes("only pdf")) {
    return "Parivahan rejected this file because it requires a PDF. Fix: Re-upload as a PDF (≤ 200 KB) or click Inject again so BS Extn converts it automatically.";
  }
  if (low.includes("exceed") || (low.includes("size") && low.includes("200"))) {
    return "File is larger than Parivahan's 200 KB limit. Fix: Re-upload a compressed copy (≤ 200 KB) in BS Desk / BS Mobile.";
  }
  if (low.includes("http 400") || low.includes("http 403") || low.includes("http 404") || low.includes("expired") || low.includes("jwt")) {
    return "The secure download link expired or the file is missing in cloud storage. Fix: Click Refresh on the booking in BS Extn to get a fresh link.";
  }
  if (low.includes("networkerror") || low.includes("failed to fetch")) {
    return "Internet connection dropped while fetching the file. Fix: Check Wi-Fi/internet and click Inject again.";
  }
  if (low.includes("no reply from parivahan")) {
    return "Parivahan page stopped responding (slow server or busy popup). Fix: Close any alert popup on Parivahan, refresh the tab (F5), and retry.";
  }
  if (low.includes("dms") || low.includes("not responding")) {
    return `Parivahan server error: "${s}". Fix: Wait 10–15 seconds and click Inject/Upload again.`;
  }
  if (low.includes("please select")) {
    return `Parivahan requires a dropdown choice first ("${s}"). Fix: Select the Sub Category dropdown on Parivahan, then click Inject again.`;
  }
  if (low.includes("modify document") || low.includes("already uploaded")) {
    return "This document is already uploaded & Digitally Signed on Parivahan. Fix: Click '> Next' to move to an unsigned page (or click '+ Modify Document' on Parivahan to replace it).";
  }
  if (low.includes("slot") && low.includes("not found")) {
    return "Parivahan's file upload box was not found (the page may have changed). Fix: Click '↻ Scan Vahan Slots' and try Inject again.";
  }
  if (low.includes("upload document") && low.includes("not found")) {
    return "The '+ Upload Document' button is not visible on this Parivahan page. Fix: Check if an Alert popup is covering it or if the document is already Digitally Signed.";
  }
  return `${s}${context ? ` (${context})` : ""}`;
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

let _yhBusyCount = 0;
function yhSetBusy(delta) {
  _yhBusyCount = Math.max(0, _yhBusyCount + delta);
  if (document.body) document.body.classList.toggle("yh-ext-busy", _yhBusyCount > 0);
}

async function bgMessage(payload) {
  yhSetBusy(1);
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (res) => {
      yhSetBusy(-1);
      resolve(res || { ok: false });
    });
  });
}

async function activeTabMessage(payload) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return { ok: false, error: "No active browser tab" };
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        resolve({ ok: false, error: "No reply from Parivahan page. Refresh the Parivahan tab & try again." });
      }
    }, 15000);
    chrome.tabs.sendMessage(tab.id, payload, (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: humanizeError(chrome.runtime.lastError.message, "Parivahan tab") });
      } else {
        resolve(res || { ok: false, error: "Empty response from Parivahan page. Fix: Refresh the Parivahan tab (F5) and retry." });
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
  const dscChecked = Boolean(document.getElementById("chk-dsc-ready")?.checked);
  if (!badge) return;
  if (vahanScan.dsc?.hasDscWarning) {
    badge.className = "doc-badge err";
    badge.textContent = "DSC Not Detected on Page";
  } else if (vahanScan.dsc?.hasCertOptions || dscSignerReachable) {
    badge.className = "doc-badge ok";
    badge.textContent = "Signer Ready";
  } else if (dscChecked) {
    badge.className = "doc-badge ok";
    badge.textContent = "Ready (Confirmed ✓)";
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

function mk(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "style") node.style.cssText = v;
    else if (k === "text") node.textContent = v;
    else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  for (const ch of children) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.appendChild(typeof ch === "string" ? document.createTextNode(ch) : ch);
  }
  return node;
}

function renderBookingRows(listEl, items) {
  document.getElementById("kpi-queue").textContent = String(items.length).padStart(2, "0");
  listEl.replaceChildren();
  if (items.length === 0) {
    listEl.appendChild(
      mk("div", {
        style: "padding:14px;text-align:center;font-size:11px;color:var(--muted);",
        text: "No matching bookings found.",
      })
    );
    return;
  }
  for (const b of items) {
    const fullName = `${b.customer_name}${b.customer_surname ? ` ${b.customer_surname}` : ""}`;
    const row = mk("div", { class: "row-item" }, [
      mk("div", { class: "ri-left" }, [
        mk("div", { class: "veh-icon", text: "🛵" }),
        mk("div", {}, [
          mk("div", { class: "ri-code", text: `${b.booking_number} · STAGE ${b.stage}` }),
          mk("div", { class: "ri-name", text: fullName }),
          mk("div", { class: "ri-sub" }, [
            mk("span", { text: b.model || "" }),
            mk("span", { class: `doc-badge ${b.stage === 5 ? "ok" : "warn"}`, text: b.stage_label || "" }),
          ]),
        ]),
      ]),
      mk("button", { class: "ri-btn", text: "Select →" }),
    ]);
    row.addEventListener("click", () => openBooking(b.id));
    listEl.appendChild(row);
  }
}

function filterQueueLocal(query = "") {
  const list = document.getElementById("booking-list");
  const q = query.trim().toLowerCase();
  if (!q) {
    renderBookingRows(list, bookings);
    return;
  }
  const filtered = bookings.filter((b) =>
    `${b.booking_number} ${b.customer_name} ${b.customer_surname || ""} ${b.model}`.toLowerCase().includes(q)
  );
  renderBookingRows(list, filtered);
}

async function loadQueue(query = "", forceRefresh = false) {
  const url = `${crmUrl}/api/rto/ready?t=${Date.now()}`;
  const dot = document.getElementById("crm-dot");
  const lbl = document.getElementById("crm-status-lbl");
  const authBanner = document.getElementById("auth-banner");
  const list = document.getElementById("booking-list");
  const btnRefresh = document.getElementById("btn-refresh-queue");
  const btnReload = document.getElementById("btn-reload-list");

  if (forceRefresh) {
    payloadCache.clear();
    docCache.clear();
    lbl.textContent = "Syncing…";
    if (btnRefresh) { btnRefresh.disabled = true; btnRefresh.textContent = "…"; }
    if (btnReload) { btnReload.disabled = true; btnReload.textContent = "Refreshing…"; }
  }

  let res;
  try {
    res = await bgMessage({ type: "FETCH_CRM_JSON", url });
  } finally {
    if (btnRefresh) { btnRefresh.disabled = false; btnRefresh.textContent = "↻"; }
    if (btnReload) { btnReload.disabled = false; btnReload.textContent = "Refresh"; }
  }

  if (!res || !res.ok || res.status === 401) {
    dot.className = "live-dot off";
    lbl.textContent = "Sign In";
    document.getElementById("staff-info").textContent = "CRM session required";
    authBanner.style.display = "block";
    list.replaceChildren(
      mk("div", {
        style: "padding:14px;text-align:center;font-size:11px;color:var(--muted);",
        text: "Sign in to Yash Honda CRM to load bookings.",
      })
    );
    return;
  }

  authBanner.style.display = "none";
  dot.className = "live-dot";
  lbl.textContent = "CRM Live";
  const user = res.data?.user;
  document.getElementById("staff-info").textContent = user ? `${user.name} · ${user.role}` : "Connected";
  bookings = res.data?.bookings || [];
  filterQueueLocal(query);
  if (forceRefresh) {
    showToast("s1", "ok", `Refreshed ${bookings.length} booking(s) live.`);
  }
}

async function prefetchBookingDocs(documents) {
  const tasks = (documents || [])
    .filter((d) => Boolean(d.signedUrl) && !docCache.has(d.id))
    .map(async (d) => {
      const dl = await bgMessage({ type: "FETCH_DOC_BASE64", url: d.signedUrl, mimeType: d.mimeType });
      if (dl.ok && dl.base64) {
        docCache.set(d.id, { base64: dl.base64, mimeType: dl.mimeType });
      }
    });
  await Promise.allSettled(tasks);
}

async function openBooking(bookingId) {
  const key = String(bookingId);
  const reqId = ++latestOpenReqId;
  clearToasts();

  // Instant display from cache if already opened once
  const cachedPayload = payloadCache.get(key);
  if (cachedPayload) {
    selectedPayload = cachedPayload;
    renderWorkspace();
    showScreen("s2");
    showToast("s2", "info", "Refreshing latest status…");
  } else {
    showToast("s1", "info", "Loading booking…");
  }

  try {
    const res = await bgMessage({
      type: "FETCH_CRM_JSON",
      url: `${crmUrl}/api/rto/vahan-payload/${encodeURIComponent(key)}`,
    });
    if (reqId !== latestOpenReqId) return; // Ignore stale response
    if (!res.ok || !res.data?.booking) {
      if (!cachedPayload) {
        showToast("s1", "err", res.data?.error || res.error || `Could not load booking (HTTP ${res.status ?? 0}).`);
      } else {
        clearToasts();
      }
      return;
    }
    payloadCache.set(key, res.data);
    selectedPayload = res.data;
    clearToasts();
    renderWorkspace();
    showScreen("s2");
    void prefetchBookingDocs(selectedPayload.documents);
    void scanActiveTabAndDsc().then(() => {
      if (reqId === latestOpenReqId && selectedPayload) renderWorkspace();
    });
  } catch (err) {
    if (reqId !== latestOpenReqId) return;
    if (!cachedPayload) showToast("s1", "err", err?.message || "Failed to open booking.");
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
  fc.replaceChildren(
    mk("div", { class: "list-head" }, [
      mk("span", { text: "Booking Fields" }),
      mk("span", { class: "doc-badge ok", text: "Ready" }),
    ])
  );
  for (const [label, value] of fields) {
    const btn = mk("button", { class: "copy-btn", text: "Copy" });
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(value);
        btn.textContent = "✓ Copied";
      } catch (_e) {
        btn.textContent = "Copy failed";
      }
      setTimeout(() => { btn.textContent = "Copy"; }, 1200);
    });
    const row = mk("div", { class: "field-row" }, [
      mk("div", {}, [
        mk("div", { class: "fr-lbl", text: label }),
        mk("div", { class: "fr-val", text: value }),
      ]),
      btn,
    ]);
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
      "4. Size Threshold (≤ 200 KB)",
      preflight.oversizedCategories.length === 0,
      preflight.oversizedCategories.length === 0
        ? "All ≤ 200 KB"
        : `Oversized: ${preflight.oversizedCategories.join(", ")}`,
    ],
  ];
  pfList.replaceChildren(
    ...checks.map(([lbl, ok, badge]) =>
      mk("div", { class: "gate-item" }, [
        mk("span", { text: lbl }),
        mk("span", { class: `doc-badge ${ok ? "ok" : "err"}`, text: badge }),
      ])
    )
  );

  // Screen 3: Plain-English STOP / READY Banner + Required Parivahan Docs + Collapsed Optional Docs
  const docBadge = document.getElementById("doc-count-badge");
  docBadge.className = `doc-badge ${preflight.readyForVahan ? "ok" : "err"}`;
  docBadge.textContent = `${preflight.presentCount}/${preflight.mandatoryCount} Ready`;

  const dc = document.getElementById("docs-container");
  dc.replaceChildren();

  const banner = document.createElement("div");
  if (preflight.readyForVahan) {
    banner.className = "stop-banner ok";
    if (preflight.docsMergedOverridden) {
      banner.appendChild(mk("div", { class: "stop-title", text: "✅ READY FOR PARIVAHAN (BH/CSD Override)" }));
      banner.appendChild(
        mk("div", {
          text: `Docs override by ${preflight.docsMergedOverrideBy || "Staff"}${preflight.docsMergedOverrideNote ? `: "${preflight.docsMergedOverrideNote}"` : ""}. All uploaded files are ≤ 200 KB & ready to inject into any Parivahan slot.`,
        })
      );
    } else {
      banner.appendChild(mk("div", { class: "stop-title", text: "✅ READY FOR PARIVAHAN" }));
      banner.appendChild(
        mk("div", {
          text: `All ${preflight.mandatoryCount} required documents are uploaded, ≤ 200 KB & verified. Inject 1 file at a time for each Parivahan wizard page!`,
        })
      );
    }
  } else {
    const missingList = preflight.missingCategories || [];
    banner.className = "stop-banner err";
    banner.appendChild(mk("div", { class: "stop-title", text: "⛔ CANNOT START ON PARIVAHAN YET" }));
    banner.appendChild(
      mk("div", {}, [
        "Upload the missing red documents in the ",
        mk("strong", { text: "Desktop CRM" }),
        " or ",
        mk("strong", { text: "Phone QR" }),
        " first:",
      ])
    );
    if (!preflight.accountsGateApproved || preflight.requiresManagerOverride) {
      const ul = mk("ul", { style: "margin:4px 0 4px 16px;padding:0;" });
      if (!preflight.accountsGateApproved) {
        ul.appendChild(mk("li", {}, [mk("strong", { text: "Accounts Approval" }), " is still pending."]));
      }
      if (preflight.requiresManagerOverride) {
        ul.appendChild(mk("li", {}, [mk("strong", { text: "Manager Approval" }), " needed for document warning."]));
      }
      banner.appendChild(ul);
    }
    if (missingList.length > 0) {
      banner.appendChild(
        mk(
          "div",
          { class: "missing-chips" },
          missingList.map((m) => mk("span", { class: "missing-chip", text: m }))
        )
      );
    }
  }
  dc.appendChild(banner);

  function getSlotKeywords(doc) {
    const key = String(doc.key || "").toLowerCase();
    const map = {
      form20_1: ["form 20", "form-20", "form20"],
      form20_2: ["form 20", "form-20", "form20"],
      form20_3: ["form 20", "form-20", "form20"],
      form20_4: ["form 20", "form-20", "form20"],
      form21: ["form 21", "form-21", "form21", "sale"],
      form22: ["form 22", "form-22", "form22", "roadworthiness"],
      form60: ["form 60", "form-60", "form60", "working certificate", "bh"],
      dc: ["disclaimer", "dc"],
      pan: ["pan"],
      invoice: ["invoice", "bill"],
      vehicle_photo: ["vehicle photo", "photo"],
      chassis_print: ["chassis", "pencil"],
      light: ["light", "electricity", "address"],
      aadhaar: ["aadhaar", "aadhar", "uid"],
      rent: ["rent", "agreement", "address"],
      passport: ["passport"],
      voter: ["voter", "epic"],
      index2: ["index"],
      prop_tax: ["property"],
      bh_company_id: ["company id", "id card", "identity", "official id", "employee"],
      bh_salary_slips: ["salary", "pay slip", "payslip", "form 60", "working"],
      csd: ["csd", "service", "canteen"],
      csd_canteen: ["canteen", "grocery", "csd"],
      csd_salary: ["salary", "csd"],
      csd_allotment: ["allotment", "csd"],
      corp_gst: ["gst", "company", "authorization"],
    };
    if (map[key]) return map[key];
    // Fallback: strip leading numbering like "1. " or "10. "
    const cleaned = String(doc.category || "").replace(/^\d+\.\s*/, "").toLowerCase();
    const firstWord = cleaned.split(/\s+/)[0] || "";
    return firstWord ? [firstWord] : [];
  }

  function buildDocRow(doc) {
    const isOversized = doc.uploaded && Number(doc.sizeKb) > 200;
    const row = document.createElement("div");
    const stateCls = isOversized
      ? "state-red"
      : doc.uploaded
        ? "state-green"
        : doc.required
          ? "state-red"
          : "state-orange";
    row.className = `doc-row ${stateCls}`;

    let badgeEl;
    if (!doc.uploaded) {
      badgeEl = doc.required
        ? mk("span", { class: "doc-badge err", text: "MISSING · NEEDED" })
        : mk("span", { class: "doc-badge warn", text: "OPTIONAL" });
    } else if (!doc.nomenclatureOk) {
      badgeEl = mk("span", { class: "doc-badge err", title: doc.nomenclatureError || "", text: "Bad Name" });
    } else if (isOversized || !doc.vahanOk) {
      badgeEl = mk("span", { class: "doc-badge err", text: `${doc.sizeKb} KB > 200 · Blocked` });
    } else {
      badgeEl = mk("span", { class: "doc-badge ok", text: `${doc.sizeKb} KB · Ready ✓` });
    }

    row.appendChild(
      mk("div", { class: "dr-top" }, [
        mk("div", {}, [
          mk("div", { class: "dr-cat", text: doc.category || "" }),
          mk("div", {
            class: "dr-file",
            text: doc.uploaded
              ? doc.fileName || ""
              : doc.required
                ? "Missing — upload in CRM or Phone QR"
                : "Optional document",
          }),
        ]),
        badgeEl,
      ])
    );

    if (doc.uploaded) {
      const bottom = document.createElement("div");
      bottom.className = "dr-bottom";
      const select = document.createElement("select");
      select.className = "slot-select";
      const kws = getSlotKeywords(doc);
      if (vahanScan.slots.length === 0) {
        select.appendChild(mk("option", { value: "-1", text: "Open Parivahan upload page first" }));
      } else {
        let matchedOne = false;
        vahanScan.slots.forEach((s) => {
          const opt = document.createElement("option");
          opt.value = String(s.index);
          opt.textContent = `Slot ${s.index + 1}: ${s.label}`;
          const lbl = String(s.label || "").toLowerCase();
          if (!matchedOne && kws.some((k) => lbl.includes(k))) {
            opt.selected = true;
            matchedOne = true;
          }
          select.appendChild(opt);
        });
      }

      const statusLine = document.createElement("div");
      statusLine.style.cssText = "font-size:10.5px;font-weight:700;margin-top:4px;display:none;line-height:1.3;";
      const setRowStatus = (kind, msg) => {
        statusLine.style.display = "block";
        statusLine.style.color = kind === "ok" ? "#15803d" : kind === "err" ? "#b91c1c" : "#0369a1";
        statusLine.textContent = msg;
        showToast("s3", kind, msg);
      };

      const injectBtn = document.createElement("button");
      injectBtn.className = "inject-btn";
      injectBtn.textContent = isOversized ? "Blocked >200KB" : "Inject →";
      // Never silently disable the backup Inject button on missing scan — let click auto-scan & report exact reason!
      injectBtn.disabled = isOversized || !doc.vahanOk || !preflight.readyForVahan || !doc.signedUrl;
      if (injectBtn.disabled) {
        injectBtn.title = isOversized
          ? "File exceeds 200 KB limit"
          : !preflight.readyForVahan
            ? "Pre-flight gate not ready (check Accounts OK / docs override)"
            : !doc.signedUrl
              ? "Missing download link — click Refresh"
              : "Blocked";
      }
      injectBtn.addEventListener("click", async () => {
        if (isOversized || !doc.vahanOk) {
          setRowStatus("err", `${doc.fileName} is ${doc.sizeKb} KB, over Parivahan's 200 KB limit. Fix: Re-upload a smaller PDF (≤ 200 KB) in BS Desk or BS Mobile.`);
          return;
        }
        let slotIndex = Number(select.value);
        if (slotIndex < 0 || vahanScan.slots.length === 0) {
          injectBtn.textContent = "Scanning…";
          setRowStatus("info", "Scanning active Parivahan tab for upload slot…");
          const freshScan = await activeTabMessage({ type: "VAHAN_SCAN" });
          if (freshScan && freshScan.ok && Array.isArray(freshScan.slots) && freshScan.slots.length > 0) {
            vahanScan = freshScan;
            slotIndex = freshScan.slots[0].index;
          } else {
            injectBtn.textContent = "Inject →";
            setRowStatus(
              "err",
              freshScan?.wizard?.alreadyUploaded
                ? "This Parivahan page is already Digitally Signed (click + Modify Document if replacing)."
                : "No file upload box found on active Parivahan tab. Open an unsigned upload page & retry."
            );
            return;
          }
        }
        injectBtn.disabled = true;
        injectBtn.textContent = "…";
        setRowStatus("info", `Downloading ${doc.fileName}…`);
        try {
          let cached = docCache.get(doc.id);
          if (!cached) {
            const dl = await bgMessage({ type: "FETCH_DOC_BASE64", url: doc.signedUrl, mimeType: doc.mimeType });
            if (!dl.ok || !dl.base64) {
              injectBtn.disabled = false;
              injectBtn.textContent = "Inject →";
              setRowStatus("err", `Could not download ${doc.fileName}: ${humanizeError(dl.error, "Cloud storage")}`);
              return;
            }
            cached = { base64: dl.base64, mimeType: dl.mimeType };
            docCache.set(doc.id, cached);
          }
          const isImg = !(cached.mimeType || "").toLowerCase().includes("pdf") && !/\.pdf$/i.test(doc.fileName || "");
          if (isImg) setRowStatus("info", `Converting ${doc.fileName} to PDF for Parivahan…`);
          const pdfReady = await ensurePdfForParivahan(doc.fileName, cached);
          // Dropdown-first: select matching Parivahan Sub Category dropdown BEFORE injecting file
          setRowStatus("info", "Selecting Parivahan Sub Category dropdown…");
          await activeTabMessage({
            type: "VAHAN_SELECT_DROPDOWN",
            docKey: vahanScan?.wizard?.matchedKey || doc.key || "",
            docCategory: doc.category || "",
          });
          await new Promise((r) => setTimeout(r, 400));
          setRowStatus("info", `Injecting ${pdfReady.fileName} into Slot ${slotIndex + 1}…`);
          const inj = await activeTabMessage({
            type: "VAHAN_INJECT_FILE",
            slotIndex,
            base64: pdfReady.base64,
            fileName: pdfReady.fileName,
            mimeType: pdfReady.mimeType,
          });
          if (inj.ok) {
            injectBtn.className = "inject-btn done";
            injectBtn.textContent = "✓ Inject Again";
            injectBtn.disabled = false;
            setRowStatus("ok", `✓ Attached ${inj.attachedName || pdfReady.fileName} into Slot ${slotIndex + 1}!`);
          } else {
            injectBtn.disabled = false;
            injectBtn.textContent = "Inject →";
            setRowStatus("err", `Inject failed: ${humanizeError(inj.error, "Parivahan page")}`);
          }
        } catch (err) {
          injectBtn.disabled = false;
          injectBtn.textContent = "Inject →";
          setRowStatus("err", `Error: ${humanizeError(err?.message, "Inject")}`);
        }
      });

      bottom.appendChild(select);
      bottom.appendChild(injectBtn);
      row.appendChild(bottom);
      row.appendChild(statusLine);
    }
    return row;
  }

  // Show active Parivahan wizard document banner (e.g. Document 1 of 14 · APPLICATION FOR REGISTRATION)
  const wiz = vahanScan.wizard || {};
  const wizCard = document.getElementById("wizard-match-card");
  const wizText = document.getElementById("wizard-match-text");
  const wizSub = document.getElementById("wizard-match-sub");
  if (wizCard && wizText && wizSub) {
    if (wiz.stepLabel || wiz.docName) {
      wizCard.style.display = "block";
      wizText.textContent = [wiz.stepLabel, wiz.docName].filter(Boolean).join(" · ");
      wizSub.textContent = wiz.matchedKey
        ? `Matched CRM category: ${wiz.matchedKey.toUpperCase()} — click Inject Matched Doc (1 file at a time).`
        : "Pick the matching document below and click Inject → (1 file at a time).";
    } else {
      wizCard.style.display = "none";
    }
  }

  function docMatchesWizard(doc) {
    if (!wiz.matchedKey) return false;
    const key = wiz.matchedKey.toLowerCase();
    const cat = (doc.category || "").toLowerCase();
    const fname = (doc.fileName || "").toLowerCase();
    if (key === "form20_1") return (cat.includes("form 20") && cat.includes("pg 1")) || fname.includes("form20_pg1");
    if (key === "form20_2") return (cat.includes("form 20") && cat.includes("pg 2")) || fname.includes("form20_pg2");
    if (key === "form20_3") return (cat.includes("form 20") && cat.includes("pg 3")) || fname.includes("form20_pg3");
    if (key === "form20_4") return (cat.includes("form 20") && cat.includes("pg 4")) || fname.includes("form20_pg4");
    if (key === "vehicle_photo") return cat.includes("vehicle photo") || fname.includes("vehicle_photo");
    if (key === "prop_tax") return cat.includes("property tax") || fname.includes("prop_tax");
    if (key === "rent") return /\brent\b/.test(cat) || fname.includes("rent_agr");
    if (key === "form60") return cat.includes("form 60") || fname.includes("form60");
    if (key === "dc") return cat.includes("disclaimer") || /\bdc\b/.test(cat) || fname.startsWith("dc_");
    if (key === "chassis") return cat.includes("chassis") || cat.includes("pencil") || fname.startsWith("chassis_");
    const hay = `${cat} ${fname}`.replace(/[^a-z0-9]/g, "");
    return hay.includes(key.replace(/[^a-z0-9]/g, ""));
  }

  const requiredDocs = documents
    .filter((d) => d.required)
    .sort((a, b) => {
      const am = docMatchesWizard(a) ? 1 : 0;
      const bm = docMatchesWizard(b) ? 1 : 0;
      if (am !== bm) return bm - am;
      return Number(a.uploaded) - Number(b.uploaded);
    });
  const optionalDocs = documents.filter((d) => !d.required);

  for (const doc of requiredDocs) {
    const row = buildDocRow(doc);
    if (docMatchesWizard(doc)) {
      row.setAttribute("data-wizard-match", "1");
      row.style.border = "2px solid #2563EB";
      row.style.background = "#EFF6FF";
      const badge = document.createElement("div");
      badge.style.cssText = "font-size:10px;font-weight:800;color:#1D4ED8;margin-bottom:4px;text-transform:uppercase;";
      badge.textContent = "★ Matches Active Parivahan Page";
      row.prepend(badge);
    }
    dc.appendChild(row);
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
  crmUrl = DEFAULT_CRM_URL;
  await chrome.storage.local.remove(["crmUrl"]);

  document.getElementById("btn-open-settings").addEventListener("click", () => showScreen("s5"));
  document.querySelectorAll(".btn-back-queue").forEach((b) => b.addEventListener("click", () => showScreen("s1")));
  document.querySelectorAll(".sub-tab").forEach((t) =>
    t.addEventListener("click", () => showScreen(t.getAttribute("data-screen")))
  );

  document.getElementById("btn-crm-login").addEventListener("click", () => chrome.tabs.create({ url: `${DEFAULT_CRM_URL}/login` }));
  document.getElementById("btn-settings-login").addEventListener("click", () => chrome.tabs.create({ url: `${DEFAULT_CRM_URL}/login` }));
  document.getElementById("btn-refresh-queue").addEventListener("click", () => loadQueue(document.getElementById("queue-search").value, true));
  document.getElementById("btn-reload-list").addEventListener("click", () => loadQueue(document.getElementById("queue-search").value, true));

  document.getElementById("queue-search").addEventListener("input", (e) => {
    filterQueueLocal(e.target.value);
  });

  document.getElementById("chk-dsc-ready").addEventListener("change", renderDscStatus);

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
    // ALWAYS re-scan the live Parivahan page before injecting (never trust stale state!)
    await scanActiveTabAndDsc();
    if (selectedPayload) renderWorkspace();

    const matchedBtn = document.querySelector('#docs-container [data-wizard-match="1"] .inject-btn:not(.done)');
    if (matchedBtn && !matchedBtn.disabled) {
      matchedBtn.click();
      return;
    }

    const w = vahanScan?.wizard || {};
    const pageLabel = w.docName || w.subCategory || w.stepLabel || "this Parivahan page";
    showToast(
      "s3",
      "err",
      `No exact CRM match for "${pageLabel}". Blocked to prevent uploading the wrong document — pick the right doc below manually if needed.`
    );
  });

  let autoRunStop = false;
  let autoRunActive = false;

  function findDocForWizardKey(key) {
    if (!selectedPayload || !key) return null;
    const docs = selectedPayload.documents || [];
    return docs.find((doc) => {
      const cat = (doc.category || "").toLowerCase();
      const fname = (doc.fileName || "").toLowerCase();
      if (key === "form20_1") return (cat.includes("form 20") && cat.includes("pg 1")) || fname.includes("form20_pg1");
      if (key === "form20_2") return (cat.includes("form 20") && cat.includes("pg 2")) || fname.includes("form20_pg2");
      if (key === "form20_3") return (cat.includes("form 20") && cat.includes("pg 3")) || fname.includes("form20_pg3");
      if (key === "form20_4") return (cat.includes("form 20") && cat.includes("pg 4")) || fname.includes("form20_pg4");
      if (key === "vehicle_photo") return cat.includes("vehicle photo") || fname.includes("vehicle_photo");
      if (key === "prop_tax") return cat.includes("property tax") || fname.includes("prop_tax");
      if (key === "rent") return /\brent\b/.test(cat) || fname.includes("rent_agr");
      if (key === "form60") return cat.includes("form 60") || fname.includes("form60");
      if (key === "dc") return cat.includes("disclaimer") || /\bdc\b/.test(cat) || fname.startsWith("dc_");
      if (key === "chassis") return cat.includes("chassis") || cat.includes("pencil") || fname.startsWith("chassis_");
      const hay = `${cat} ${fname}`.replace(/[^a-z0-9]/g, "");
      return hay.includes(key.replace(/[^a-z0-9]/g, ""));
    }) || null;
  }

  function appendAutoLog(logEl, text, color) {
    logEl.appendChild(mk("div", { style: `color:${color};font-weight:600;line-height:1.35;`, text }));
    logEl.scrollTop = logEl.scrollHeight;
  }

  function setLiveAutoStatus(kind, text, autoHideMs = 0) {
    const b = document.getElementById("autorun-sticky-banner");
    if (b) {
      if (!text) {
        b.style.display = "none";
      } else {
        b.style.display = "block";
        const bg =
          kind === "ok"
            ? "#166534"
            : kind === "warn"
              ? "#92400e"
              : kind === "err"
                ? "#991b1b"
                : "#0f172a";
        b.style.background = bg;
        b.textContent = text;
        if (autoHideMs > 0) {
          setTimeout(() => {
            if (b.textContent === text) b.style.display = "none";
          }, autoHideMs);
        }
      }
    }
    void activeTabMessage({ type: "VAHAN_STATUS_PILL", text, kind, autoHideMs });
  }

  const btnAutoStart = document.getElementById("btn-autorun-start");
  const btnAutoStop = document.getElementById("btn-autorun-stop");
  const autoCard = document.getElementById("autorun-card");
  const autoSummary = document.getElementById("autorun-summary");
  const autoLog = document.getElementById("autorun-log");

  const btnCopyLog = document.getElementById("btn-autorun-copy-log");
  if (btnCopyLog) {
    btnCopyLog.addEventListener("click", async () => {
      const lines = Array.from(autoLog.children).map((el) => el.textContent || "").filter(Boolean);
      const liveVer = chrome?.runtime?.getManifest?.()?.version || "3.3.15";
      const header = `BS Extn v${liveVer} · ${selectedPayload?.booking?.booking_number || ""}\n${autoSummary.textContent}\n---`;
      const txt = `${header}\n${lines.join("\n")}`;
      try {
        await navigator.clipboard.writeText(txt);
        btnCopyLog.textContent = "✓ Copied";
      } catch {
        btnCopyLog.textContent = "Failed";
      }
      setTimeout(() => { btnCopyLog.textContent = "Copy Log"; }, 1600);
    });
  }

  btnAutoStop.addEventListener("click", () => {
    autoRunStop = true;
    autoSummary.textContent = "Stopping after current step…";
  });

  btnAutoStart.addEventListener("click", async () => {
    if (!selectedPayload || autoRunActive) return;
    const preflight = selectedPayload.preflight;
    const dscChecked = Boolean(document.getElementById("chk-dsc-ready")?.checked);
    if (!preflight || !preflight.readyForVahan) {
      const reasons = [];
      if (!preflight?.accountsGateApproved) reasons.push("Accounts OK is not approved");
      if (preflight?.missingCategories?.length && !preflight?.docsMergedOverridden) {
        reasons.push(`missing required docs (${preflight.missingCategories.slice(0, 3).join(", ")})`);
      }
      if (preflight?.oversizedCategories?.length) {
        reasons.push(`files over 200 KB (${preflight.oversizedCategories.slice(0, 2).join(", ")})`);
      }
      showToast(
        "s3",
        "err",
        `Cannot start Auto-Run yet: ${reasons.length ? reasons.join("; ") : "pre-flight checks pending"}. Fix: Complete these in BS Desk first.`
      );
      return;
    }
    if (!dscChecked) {
      showToast("s3", "err", "USB DSC checkbox is not ticked. Fix: Plug in your DSC token and tick 'USB DSC Token plugged in & PIN ready' above.");
      return;
    }
    autoRunActive = true;
    autoRunStop = false;
    btnAutoStart.disabled = true;
    btnAutoStop.style.display = "inline-block";
    autoCard.style.display = "block";
    autoLog.replaceChildren();

    let uploadedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    const seenSteps = new Set();
    const pdfReadyCache = new Map();

    try {
      // Optimization 1: Pre-download & pre-convert ALL uploaded docs to PDF before starting Page 1
      const toPrepare = (selectedPayload.documents || []).filter(
        (d) => d.uploaded && d.signedUrl && Number(d.sizeKb) <= 200 && d.vahanOk
      );
      if (toPrepare.length > 0) {
        appendAutoLog(autoLog, `Preparing ${toPrepare.length} PDF(s) upfront for fast injection…`, "#0369a1");
        let prepDone = 0;
        for (let i = 0; i < toPrepare.length; i += 3) {
          if (autoRunStop) break;
          const batch = toPrepare.slice(i, i + 3);
          await Promise.all(
            batch.map(async (d) => {
              try {
                let raw = docCache.get(d.id);
                if (!raw) {
                  const dl = await bgMessage({ type: "FETCH_DOC_BASE64", url: d.signedUrl, mimeType: d.mimeType });
                  if (dl.ok && dl.base64) {
                    raw = { base64: dl.base64, mimeType: dl.mimeType };
                    docCache.set(d.id, raw);
                  }
                }
                if (raw) {
                  const ready = await ensurePdfForParivahan(d.fileName, raw);
                  pdfReadyCache.set(d.id, ready);
                }
              } catch {
                // Will fall back to on-demand fetch if needed
              } finally {
                prepDone++;
                setLiveAutoStatus("info", `⏳ Preparing PDFs (${prepDone}/${toPrepare.length})…`);
              }
            })
          );
        }
        appendAutoLog(autoLog, `✅ Ready: ${pdfReadyCache.size}/${toPrepare.length} PDF(s) cached in memory.`, "#15803d");
      }

      for (let iter = 0; iter < 18; iter++) {
        if (autoRunStop) {
          appendAutoLog(autoLog, "■ Stopped by user.", "#475569");
          break;
        }

        const scan = await activeTabMessage({ type: "VAHAN_SCAN" });
        if (!scan || !scan.ok) {
          errorCount++;
          appendAutoLog(autoLog, "❌ Open a Parivahan upload tab first.", "#b91c1c");
          break;
        }
        vahanScan = scan;
        if (selectedPayload) renderWorkspace();
        const w = scan.wizard || {};
        const step = w.stepLabel || `Page ${iter + 1}`;
        const label = w.docName || "Unknown Document";

        if (seenSteps.has(step) && iter > 0) {
          appendAutoLog(autoLog, `■ Reached end or looped back to ${step}.`, "#475569");
          break;
        }
        seenSteps.add(step);
        autoSummary.textContent = `Running ${step}: ${label} · ✅ ${uploadedCount} · ⏭ ${skippedCount}`;
        setLiveAutoStatus("info", `▶ ${step} · ✅${uploadedCount} ⏭${skippedCount} · ${label}`);

        if (w.alreadyUploaded) {
          skippedCount++;
          appendAutoLog(autoLog, `⏭ ${step} (${label}) — Already uploaded & Digitally Signed, skipping.`, "#0369a1");
        } else {
        const doc = findDocForWizardKey(w.matchedKey);
        if (!w.matchedKey || !doc) {
          skippedCount++;
          appendAutoLog(autoLog, `⏭ ${step} (${label}) — No matching CRM slot, skipping.`, "#64748b");
        } else if (!doc.uploaded) {
          if (doc.required) {
            errorCount++;
            appendAutoLog(autoLog, `❌ ${step} (${label}) — Missing in CRM (${doc.category}).`, "#b91c1c");
          } else {
            skippedCount++;
            appendAutoLog(autoLog, `⏭ ${step} (${label}) — Optional & not uploaded.`, "#64748b");
          }
        } else if (Number(doc.sizeKb) > 200 || !doc.vahanOk) {
          errorCount++;
          appendAutoLog(autoLog, `❌ ${step} (${label}) — Blocked (${doc.sizeKb} KB > 200 KB).`, "#b91c1c");
        } else if (!scan.slots || scan.slots.length === 0) {
          errorCount++;
          appendAutoLog(autoLog, `❌ ${step} (${label}) — No file upload input found.`, "#b91c1c");
          break;
        } else {
          let pdfReady = pdfReadyCache.get(doc.id);
          if (!pdfReady) {
            let payloadFile = docCache.get(doc.id);
            if (!payloadFile && doc.signedUrl) {
              const dl = await bgMessage({ type: "FETCH_DOC_BASE64", url: doc.signedUrl, mimeType: doc.mimeType });
              if (dl.ok && dl.base64) {
                payloadFile = { base64: dl.base64, mimeType: dl.mimeType };
                docCache.set(doc.id, payloadFile);
              }
            }
            if (payloadFile) {
              pdfReady = await ensurePdfForParivahan(doc.fileName, payloadFile);
              pdfReadyCache.set(doc.id, pdfReady);
            }
          }
          if (!pdfReady) {
            errorCount++;
            appendAutoLog(autoLog, `❌ ${step} (${label}) — Could not download PDF from storage.`, "#b91c1c");
          } else {
            // Auto-select Sub-Category / Document dropdown before injecting file
            setLiveAutoStatus("info", `▶ ${step} · ✅${uploadedCount} ⏭${skippedCount} · Dropdown…`);
            const dd = await activeTabMessage({
              type: "VAHAN_SELECT_DROPDOWN",
              docKey: w.matchedKey || doc.key || "",
              docCategory: doc.category || "",
            });
            if (dd && dd.selected && Array.isArray(dd.picked) && dd.picked.length > 0) {
              appendAutoLog(autoLog, `  ↳ Selected dropdown: ${dd.picked.join(", ")}`, "#0369a1");
              await new Promise((r) => setTimeout(r, 450));
            }
            setLiveAutoStatus("info", `▶ ${step} · ✅${uploadedCount} ⏭${skippedCount} · Injecting ${pdfReady.fileName}…`);
            let inj = await activeTabMessage({
              type: "VAHAN_INJECT_FILE",
              slotIndex: scan.slots[0].index,
              base64: pdfReady.base64,
              fileName: pdfReady.fileName,
              mimeType: pdfReady.mimeType,
            });
            // Auto-retry once on transient PrimeFaces DOM refresh
            if (!inj || !inj.ok) {
              appendAutoLog(autoLog, `  ↻ Retrying inject on ${step} after 2s…`, "#b45309");
              await new Promise((r) => setTimeout(r, 2000));
              inj = await activeTabMessage({
                type: "VAHAN_INJECT_FILE",
                slotIndex: scan.slots[0].index,
                base64: pdfReady.base64,
                fileName: pdfReady.fileName,
                mimeType: pdfReady.mimeType,
              });
            }
            if (!inj || !inj.ok) {
              errorCount++;
              appendAutoLog(autoLog, `❌ ${step} (${label}) — Inject failed: ${humanizeError(inj?.error)}`, "#b91c1c");
              break;
            }
            await new Promise((r) => setTimeout(r, 350));
            const up = await activeTabMessage({ type: "VAHAN_CLICK_UPLOAD" });
            if (!up || !up.ok) {
              if (up?.alreadyUploaded) {
                skippedCount++;
                appendAutoLog(autoLog, `⏭ ${step} (${label}) — Already uploaded on Parivahan.`, "#0369a1");
              } else if (up?.needsOperator) {
                errorCount++;
                appendAutoLog(autoLog, `⏸ ${step} (${label}) — Paused: ${humanizeError(up.error)}`, "#b45309");
                break;
              } else {
                errorCount++;
                appendAutoLog(autoLog, `❌ ${step} (${label}) — Upload stopped: ${humanizeError(up?.error)}`, "#b91c1c");
                break;
              }
            } else {
              uploadedCount++;
              appendAutoLog(
                autoLog,
                `✅ ${step} (${label}) — ${up.confirmedSigned ? "Confirmed on Parivahan" : "Uploaded"}: ${pdfReady.fileName} (${doc.sizeKb} KB)`,
                "#15803d"
              );
            }
          }
        }
        }

        if (autoRunStop) break;
        await new Promise((r) => setTimeout(r, 900));
        const nxt = await activeTabMessage({ type: "VAHAN_CLICK_NEXT", prevStep: w.stepLabel || "" });
        if (!nxt || !nxt.ok) {
          appendAutoLog(autoLog, `■ Stopped moving next: ${nxt?.error || "Reached last page"}`, "#475569");
          break;
        }
        if (!nxt.changed) {
          appendAutoLog(autoLog, "■ Reached final page (Next did not advance).", "#475569");
          break;
        }
        // Extra settle window so PrimeFaces ViewState finishes rebuilding before next page scan
        await new Promise((r) => setTimeout(r, 1500));
      }
    } catch (err) {
      errorCount++;
      appendAutoLog(autoLog, `❌ Auto-Run stopped: ${humanizeError(err?.message, "Auto-Run")}`, "#b91c1c");
    } finally {
      autoRunActive = false;
      btnAutoStart.disabled = false;
      btnAutoStop.style.display = "none";
      const finalMsg = `Done · ✅ ${uploadedCount} Uploaded · ⏭ ${skippedCount} Skipped · ❌ ${errorCount} Error(s)`;
      autoSummary.textContent = finalMsg;
      setLiveAutoStatus(errorCount > 0 ? "warn" : "ok", finalMsg, 5000);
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
    crmUrl = DEFAULT_CRM_URL;
    showToast("s5", "info", "Testing connection…");
    await loadQueue("", true);
    showToast("s5", "ok", "Connected to https://yhbs.swaniki.com.");
  });

  // === v3.2.1: What's New Banner (with Dismiss) & How-to-Use Guide ===
  const EXT_VERSION = chrome?.runtime?.getManifest?.()?.version || "3.3.15";
  const wnBanner = document.getElementById("whatsnew-banner");
  const { lastSeenVersion } = await chrome.storage.local.get({ lastSeenVersion: "" });
  if (wnBanner && lastSeenVersion !== EXT_VERSION) {
    wnBanner.style.display = "block";
  }

  async function dismissWhatsNew() {
    if (wnBanner) wnBanner.style.display = "none";
    await chrome.storage.local.set({ lastSeenVersion: EXT_VERSION });
  }

  const wire = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("click", fn);
  };

  wire("btn-wn-dismiss", () => { void dismissWhatsNew(); });
  wire("btn-wn-gotit", () => { void dismissWhatsNew(); });
  wire("btn-wn-more", () => showScreen("s6"));
  wire("btn-wn-howto", () => showScreen("s7"));
  wire("btn-footer-whatsnew", () => showScreen("s6"));
  wire("btn-footer-howto", () => showScreen("s7"));
  wire("btn-s6-back", () => showScreen("s1"));
  wire("btn-s6-howto", () => showScreen("s7"));
  wire("btn-s6-dismiss", async () => {
    await dismissWhatsNew();
    showScreen("s1");
  });
  wire("btn-s7-back", () => showScreen("s1"));
  wire("btn-s7-whatsnew", () => showScreen("s6"));
  wire("btn-s7-done", () => showScreen("s1"));

  await Promise.all([scanActiveTabAndDsc(), loadQueue()]);
});
