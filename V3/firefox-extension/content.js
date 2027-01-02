(() => {
  function base64ToUint8Array(base64) {
    const raw = atob(base64);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
  }

  function getLabelForElement(el) {
    if (el.id) {
      const explicit = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (explicit && explicit.textContent) return explicit.textContent.trim();
    }
    const row = el.closest("tr");
    if (row) {
      const cells = Array.from(row.querySelectorAll("td,th"))
        .map((c) => c.textContent?.replace(/\s+/g, " ").trim())
        .filter(Boolean);
      if (cells.length > 0) return cells.slice(0, 2).join(" · ").slice(0, 80);
    }
    const container = el.closest("div,td,li,fieldset");
    if (container) {
      const lbl = container.querySelector("label,span,strong,b");
      if (lbl && lbl.textContent) return lbl.textContent.replace(/\s+/g, " ").trim().slice(0, 80);
    }
    return el.getAttribute("aria-label") || el.name || el.id || "Upload Slot";
  }

  function detectDscInDom() {
    const text = (document.body?.innerText || "").toLowerCase();
    const hasDscWarning =
      text.includes("dsc not connected") ||
      text.includes("dsc not found") ||
      text.includes("insert dsc") ||
      text.includes("token not detected");
    const dscSelect = document.querySelector('select[id*="dsc" i], select[name*="dsc" i], select[id*="cert" i]');
    const hasCertOptions = Boolean(dscSelect && dscSelect.options && dscSelect.options.length > 1);
    return {
      hasDscWidget: Boolean(dscSelect) || text.includes("dsc") || text.includes("digital signature"),
      hasDscWarning,
      hasCertOptions,
    };
  }

  function detectWizardDocument() {
    const bodyText = document.body?.innerText || "";
    const stepMatch = bodyText.match(/Document\s*\(\s*(\d+)\s*of\s*(\d+)\s*\)/i);
    const stepLabel = stepMatch ? `Document ${stepMatch[1]} of ${stepMatch[2]}` : "";

    let docName = "";
    let subCategory = "";

    const cleanOpt = (t) =>
      String(t || "")
        .replace(/^-+\s*select\s*-+/i, "")
        .replace(/^select\s*(one|category|sub\s*category)?\s*/i, "")
        .replace(/\s+/g, " ")
        .trim();

    // 1. Read Parivahan's ACTUAL "Sub Category" dropdown FIRST (most reliable!)
    const selects = Array.from(document.querySelectorAll("select")).filter((s) => s.offsetParent !== null);
    for (const sel of selects) {
      const rawText = (sel.options?.[sel.selectedIndex]?.text || "").trim();
      const text = cleanOpt(rawText);
      const labelTxt = getLabelForElement(sel).toLowerCase();
      const meta = `${sel.id} ${sel.name} ${labelTxt}`.toLowerCase();
      if (meta.includes("dsc") || meta.includes("cert") || meta.includes("sign")) continue;
      if (!subCategory && (meta.includes("sub") || meta.includes("subcat"))) {
        if (text && !/^[-—\s]*$/.test(text)) subCategory = text;
      }
    }

    // 2. Read the visible Document Category title box directly near "Document (X of Y)"
    const docNodes = Array.from(document.querySelectorAll("label, span, div, input[readonly], input[disabled]"));
    const headerIdx = docNodes.findIndex((el) => {
      const txt = (el.tagName === "INPUT" ? el.value : el.textContent || "").replace(/\s+/g, " ").trim();
      return /^Document\s*\(\s*\d+\s*of\s*\d+\s*\)/i.test(txt);
    });
    if (headerIdx >= 0) {
      for (const el of docNodes.slice(headerIdx + 1, headerIdx + 10)) {
        const txt = cleanOpt(el.tagName === "INPUT" ? el.value : el.textContent || "");
        if (
          txt.length >= 4 &&
          txt.length <= 80 &&
          !/digitally signed|sub category|upload document|modify document|application no|owner details/i.test(txt)
        ) {
          docName = txt;
          break;
        }
      }
    }

    // Fallback: only if we still didn't get a subCategory, scan visible non-DSC selects carefully
    if (!subCategory && !docName) {
      for (const sel of selects) {
        const text = cleanOpt(sel.options?.[sel.selectedIndex]?.text || "");
        const meta = `${sel.id} ${sel.name}`.toLowerCase();
        if (text && !meta.includes("dsc") && !meta.includes("cert")) {
          subCategory = text;
          break;
        }
      }
    }

    // Strict matcher: prioritize Sub Category FIRST so a stray dropdown NEVER overrides Disclaimer/Aadhaar/Rent!
    function matchText(raw) {
      const hay = String(raw || "").toLowerCase();
      if (!hay) return "";
      if (hay.includes("aadhaar") || hay.includes("aadhar") || hay.includes("uidai") || /\buid\b/.test(hay)) return "aadhaar";
      if (hay.includes("form 60") || hay.includes("form-60") || hay.includes("form60")) return "form60";
      if (hay.includes("rent agreement") || /\brental\b/.test(hay) || hay.includes("leave and license") || /\brent\b/.test(hay)) return "rent";
      if (hay.includes("electricity") || hay.includes("light bill") || hay.includes("mseb") || hay.includes("msedcl") || hay.includes("power bill")) return "light";
      if (hay.includes("property tax")) return "prop_tax";
      if (hay.includes("body building") || hay.includes("form 22a") || hay.includes("form-22a") || hay.includes("form22a")) return "";
      if (/\bpan\b/.test(hay) || hay.includes("permanent account") || hay.includes("income proof")) return "pan";
      if (hay.includes("passport")) return "passport";
      if (hay.includes("voter") || hay.includes("epic")) return "voter";
      if (hay.includes("disclaimer") || hay.includes("delivery challan") || /\bdc\b/.test(hay) || hay.includes("declaration") || hay.includes("confirmation of data")) return "dc";
      if (hay.includes("chassis") || hay.includes("pencil") || /\bframe\b/.test(hay) || /\bvin\b/.test(hay)) return "chassis";
      if (hay.includes("sale certificate") || hay.includes("form 21") || hay.includes("form-21")) return "form21";
      if (hay.includes("road worthiness") || hay.includes("form 22") || hay.includes("form-22") || hay.includes("initial certificate") || hay.includes("compliance")) return "form22";
      if (hay.includes("vehicle photo") || hay.includes("bike photo") || hay.includes("photo of vehicle")) return "vehicle_photo";
      if (hay.includes("invoice") || (hay.includes("bill") && hay.includes("tax"))) return "invoice";
      if (hay.includes("csd") || hay.includes("defence") || hay.includes("canteen")) return "csd";
      if (hay.includes("gst") || hay.includes("corporate")) return "corp";
      if (hay.includes("exchange") || hay.includes("old vehicle")) return "exch";
      if (hay.includes("insurance")) return ""; // Never auto-inject insurance unless explicitly matched
      if (hay.includes("form 20") || hay.includes("form-20") || hay.includes("application for registration")) {
        if (hay.includes("pg 4") || hay.includes("page 4") || hay.includes("part 4")) return "form20_4";
        if (hay.includes("pg 3") || hay.includes("page 3") || hay.includes("part 3")) return "form20_3";
        if (hay.includes("pg 2") || hay.includes("page 2") || hay.includes("part 2")) return "form20_2";
        if (hay.includes("pg 1") || hay.includes("page 1") || hay.includes("part 1")) return "form20_1";
        return "form20_unspecified";
      }
      return "";
    }

    // Match Sub Category FIRST, then Document Category name!
    let matchedKey = matchText(subCategory) || matchText(docName);
    if (matchedKey === "form20_unspecified") {
      const other = matchText(docName);
      if (other && other.startsWith("form20_") && other !== "form20_unspecified") {
        matchedKey = other;
      } else {
        const slotM = (stepLabel || "").match(/\b(\d+)\b/);
        const slotNum = slotM ? Number(slotM[1]) : 0;
        matchedKey = slotNum === 1 ? "form20_3" : "form20_1";
      }
    }

    const hasUploadBtn = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], a, span[role="button"], div[role="button"], .ui-button'))
      .some((el) => el.offsetParent !== null && !el.disabled && /upload document|^\+\s*upload$|^upload$/i.test(`${el.innerText || ""} ${el.value || ""}`.replace(/\s+/g, " ").trim()));
    const hasModifyBtn = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], a, span[role="button"], div[role="button"], .ui-button'))
      .some((el) => el.offsetParent !== null && !el.disabled && /modify document/i.test(`${el.innerText || ""} ${el.value || ""}`.replace(/\s+/g, " ").trim()));
    const alreadyUploaded = hasModifyBtn && !hasUploadBtn && /digitally signed/i.test(bodyText);

    return {
      stepLabel,
      docName: [docName, subCategory].filter(Boolean).join(" · ") || subCategory || docName,
      subCategory,
      matchedKey,
      alreadyUploaded,
    };
  }

  function scanVahanPage() {
    const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
    const slots = fileInputs.map((el, index) => ({
      index,
      id: el.id || "",
      name: el.name || "",
      accept: el.accept || "",
      label: getLabelForElement(el),
      hasFile: Boolean(el.files && el.files.length > 0),
    }));

    const textInputs = Array.from(
      document.querySelectorAll('input[type="text"], input[type="tel"], input[type="email"], input:not([type]), textarea')
    ).filter((el) => el.offsetParent !== null && !el.disabled && !el.readOnly);

    return {
      ok: true,
      url: window.location.href,
      slots,
      fillableCount: textInputs.length,
      dsc: detectDscInDom(),
      wizard: detectWizardDocument(),
    };
  }

  function injectFileIntoSlot(slotIndex, base64, fileName, mimeType) {
    try {
      const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      const target = fileInputs[slotIndex];
      if (!target) {
        return {
          ok: false,
          error: `Upload Slot ${slotIndex + 1} was not found (${fileInputs.length} upload box(es) visible). Fix: Click '↻ Scan Vahan Slots' and try again.`,
        };
      }

      const bytes = base64ToUint8Array(base64);
      const safeName = fileName || "document.pdf";
      const safeType = mimeType || (safeName.toLowerCase().endsWith(".jpg") ? "image/jpeg" : "application/pdf");

      // Stay in the content-script world so Firefox Xray never throws on Symbol.iterator
      const file = new File([bytes], safeName, { type: safeType, lastModified: Date.now() });
      const dt = new DataTransfer();
      dt.items.add(file);

      try {
        target.files = dt.files;
      } catch (_assignErr) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files")?.set;
        if (setter) setter.call(target, dt.files);
        else throw _assignErr;
      }

      target.dispatchEvent(new Event("input", { bubbles: true }));
      target.dispatchEvent(new Event("change", { bubbles: true }));
      target.dispatchEvent(new Event("blur", { bubbles: true }));

      try {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch (_e) {}

      const row = target.closest("tr,div");
      if (row) {
        const prev = row.style.outline;
        const prevBg = row.style.backgroundColor;
        row.style.outline = "2px solid #059669";
        row.style.backgroundColor = "rgba(16, 185, 129, 0.08)";
        setTimeout(() => {
          row.style.outline = prev;
          row.style.backgroundColor = prevBg;
        }, 2500);
      }

      return {
        ok: true,
        fileName: safeName,
        attachedCount: target.files ? target.files.length : 0,
        attachedName: target.files && target.files[0] ? target.files[0].name : safeName,
      };
    } catch (err) {
      return { ok: false, error: `Browser could not attach the file (${err?.message || String(err)}). Fix: Refresh the Parivahan tab (F5) and retry.` };
    }
  }

  let _yhPillTimer = null;
  function showPageStatusPill(text, kind = "info", autoHideMs = 0) {
    let el = document.getElementById("yh-bs-extn-status-pill");
    if (!text) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement("div");
      el.id = "yh-bs-extn-status-pill";
      el.style.cssText = [
        "position:fixed",
        "left:16px",
        "bottom:16px",
        "z-index:2147483647",
        "pointer-events:none",
        "max-width:340px",
        "padding:8px 13px",
        "border-radius:10px",
        "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif",
        "font-size:12px",
        "font-weight:700",
        "line-height:1.35",
        "box-shadow:0 8px 24px rgba(15,23,42,0.28)",
        "border:1px solid rgba(255,255,255,0.25)",
        "transition:opacity 0.2s ease",
      ].join(";");
      document.documentElement.appendChild(el);
    }
    const palette =
      kind === "ok"
        ? ["#166534", "#ffffff"]
        : kind === "warn"
          ? ["#92400e", "#fffbeb"]
          : kind === "err"
            ? ["#991b1b", "#fef2f2"]
            : ["#0f172a", "#f8fafc"];
    el.style.background = palette[0];
    el.style.color = palette[1];
    el.textContent = `BS Extn · ${text}`;
    el.style.opacity = "1";
    if (_yhPillTimer) clearTimeout(_yhPillTimer);
    if (autoHideMs > 0) {
      _yhPillTimer = setTimeout(() => {
        if (el) el.remove();
      }, autoHideMs);
    }
  }

  function waitForPrimeFacesIdle(timeoutMs = 2000) {
    return new Promise((resolve) => {
      const start = Date.now();
      let settledTimer = null;
      const observer = new MutationObserver(() => {
        if (settledTimer) clearTimeout(settledTimer);
        settledTimer = setTimeout(done, 180);
      });
      function done() {
        observer.disconnect();
        resolve();
      }
      if (document.body) {
        observer.observe(document.body, { childList: true, subtree: true });
      }
      const check = () => {
        const pfBusy =
          typeof window.PrimeFaces?.ajax?.Queue?.isEmpty === "function" &&
          !window.PrimeFaces.ajax.Queue.isEmpty();
        if (!pfBusy && Date.now() - start > 150) {
          if (settledTimer) clearTimeout(settledTimer);
          settledTimer = setTimeout(done, 120);
          return;
        }
        if (Date.now() - start >= timeoutMs) {
          done();
          return;
        }
        setTimeout(check, 100);
      };
      setTimeout(check, 80);
    });
  }

  function autoFillFields(booking) {
    if (!booking) return { ok: false, filled: 0 };
    const fullName = [booking.customer_name, booking.customer_surname].filter(Boolean).join(" ").trim().toUpperCase();
    const mappings = [
      { keys: ["owner name", "applicant name", "buyer name", "cust name", "o_name"], value: fullName },
      { keys: ["father", "husband", "f_name", "guardian"], value: (booking.father_name || "").toUpperCase() },
      { keys: ["mobile", "phone", "mob_no", "contact"], value: booking.customer_mobile || "" },
      { keys: ["email", "mail"], value: booking.customer_email || "" },
      { keys: ["address", "add1", "c_add", "p_add"], value: booking.address || "" },
      { keys: ["city", "taluka", "district"], value: booking.city || "" },
      { keys: ["pincode", "pin code", "postal code", "postal"], value: booking.pincode || "" },
      { keys: ["chassis", "chasi", "vin"], value: booking.chassis_number || "" },
      { keys: ["financier", "hypothecation", "fncr"], value: booking.financier || "" },
    ];

    const inputs = Array.from(
      document.querySelectorAll('input[type="text"], input[type="tel"], input[type="email"], input:not([type]), textarea')
    ).filter((el) => {
      if (el.offsetParent === null || el.disabled || el.readOnly) return false;
      const hint = `${el.id} ${el.name} ${el.placeholder || ""}`.toLowerCase();
      // Never touch CAPTCHA, OTP, or password fields
      if (hint.includes("captcha") || hint.includes("otp") || hint.includes("pin_code_auth")) return false;
      return true;
    });

    let filled = 0;
    for (const el of inputs) {
      const label = getLabelForElement(el).toLowerCase();
      const meta = `${el.id} ${el.name} ${el.placeholder || ""} ${label}`.toLowerCase();
      if (meta.includes("captcha") || meta.includes("otp")) continue;

      for (const m of mappings) {
        if (!m.value) continue;
        if (m.keys.some((k) => meta.includes(k))) {
          el.focus();
          el.value = m.value;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
          el.dispatchEvent(new Event("blur", { bubbles: true }));
          el.style.outline = "2px solid #059669";
          setTimeout(() => { el.style.outline = ""; }, 1800);
          filled++;
          break;
        }
      }
    }

    return { ok: true, filled };
  }

  function findVisibleAlertText() {
    const selectors = [
      '.ui-dialog[aria-hidden="false"]',
      '.ui-dialog[style*="display: block"]',
      '.ui-confirm-dialog[style*="display: block"]',
      '.ui-messages-error',
      '.ui-growl-item',
      '[role="alert"]',
      '[role="dialog"]',
    ];
    for (const sel of selectors) {
      const nodes = Array.from(document.querySelectorAll(sel));
      for (const n of nodes) {
        if (n.offsetParent === null) continue;
        const txt = (n.innerText || n.textContent || "").replace(/\s+/g, " ").trim();
        if (!txt) continue;
        if (/alert|unable|error|fail|not responding|invalid|exceed|size|dms|please select/i.test(txt)) {
          return txt.slice(0, 180);
        }
      }
    }
    return "";
  }

  async function clickUploadAndCheck() {
    // Check first if Parivahan already showed an Alert dialog (e.g. "Only PDF are allowed!!!")
    const preAlert = findVisibleAlertText();
    if (preAlert) {
      return { ok: false, error: preAlert };
    }

    const candidates = Array.from(
      document.querySelectorAll('button, input[type="submit"], input[type="button"], a, span[role="button"], div[role="button"], .ui-button')
    ).filter((el) => el.offsetParent !== null && !el.disabled);

    const btn = candidates.find((el) => {
      const txt = `${el.innerText || ""} ${el.value || ""} ${el.title || ""} ${el.getAttribute("aria-label") || ""}`
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      return txt.includes("upload document") || txt === "+ upload" || txt === "upload";
    });

    if (!btn) {
      const hasModify = candidates.some((el) => /modify document/i.test(`${el.innerText || ""} ${el.value || ""}`));
      if (hasModify) {
        return { ok: false, alreadyUploaded: true, error: "Already uploaded on Parivahan ('+ Modify Document' shown)." };
      }
      return { ok: false, error: "Could not find visible '+ Upload Document' button on this page. Fix: Close any Parivahan alert popup or check if this document is already Digitally Signed." };
    }

    btn.click();

    // Safer Auto-Run: wait for REAL DOM proof (Digitally Signed / + Modify Document / Alert dialog)
    // instead of guessing with a blind timer! Up to 15 seconds for slow Parivahan DMS / DSC token.
    const startedAt = Date.now();
    const maxWaitMs = 15000;
    while (Date.now() - startedAt < maxWaitMs) {
      await new Promise((r) => setTimeout(r, 450));
      const secs = Math.min(15, Math.max(1, Math.round((Date.now() - startedAt) / 1000)));
      showPageStatusPill(`⏳ Waiting for Parivahan / DSC confirmation (${secs}s / 15s)…`, "info");
      const alertTxt = findVisibleAlertText();
      if (alertTxt) {
        showPageStatusPill(`❌ ${alertTxt}`, "err", 8000);
        return { ok: false, error: alertTxt };
      }
      const curBody = document.body?.innerText || "";
      const hasModifyNow = Array.from(
        document.querySelectorAll('button, input[type="submit"], input[type="button"], a, span[role="button"], div[role="button"], .ui-button')
      ).some((el) => el.offsetParent !== null && !el.disabled && /modify document/i.test(`${el.innerText || ""} ${el.value || ""}`));
      const hasUploadNow = Array.from(
        document.querySelectorAll('button, input[type="submit"], input[type="button"], a, span[role="button"], div[role="button"], .ui-button')
      ).some((el) => el.offsetParent !== null && !el.disabled && /upload document|^\+\s*upload$|^upload$/i.test(`${el.innerText || ""} ${el.value || ""}`.replace(/\s+/g, " ").trim()));
      const isSignedNow = /digitally signed/i.test(curBody) && hasModifyNow && !hasUploadNow;
      if (isSignedNow || hasModifyNow) {
        showPageStatusPill("✅ Confirmed on Parivahan!", "ok", 3000);
        return { ok: true, confirmedSigned: true, wizard: detectWizardDocument() };
      }
    }

    showPageStatusPill("⏸ Waiting for DSC / operator confirmation…", "warn", 10000);
    return {
      ok: false,
      needsOperator: true,
      error: "Still waiting for Parivahan / DSC confirmation after 15 seconds. Finish any DSC PIN prompt, confirm the document shows 'Digitally Signed', then move to the next page and click Auto-Run again.",
    };
  }

  async function clickNextPage(prevStep) {
    const candidates = Array.from(document.querySelectorAll('a, button, span[role="button"], input[type="button"]'))
      .filter((el) => el.offsetParent !== null && !el.disabled);

    const nextBtn = candidates.find((el) => {
      const txt = (el.innerText || el.value || "").trim();
      const meta = `${el.title || ""} ${el.getAttribute("aria-label") || ""} ${el.className || ""} ${el.id || ""}`.toLowerCase();
      if (meta.includes("prev") || txt === "<" || txt === "‹" || txt === "«") return false;
      if (txt === ">" || txt === "›" || txt === "»") return true;
      if (meta.includes("next") || meta.includes("seek-next") || meta.includes("carat-1-e") || meta.includes("triangle-1-e") || meta.includes("arrowthick-1-e")) {
        return true;
      }
      if (el.querySelector && el.querySelector(".ui-icon-carat-1-e, .ui-icon-triangle-1-e, .ui-icon-seek-next, .fa-chevron-right, .fa-angle-right")) {
        return true;
      }
      return false;
    });

    if (!nextBtn) {
      return { ok: false, error: "Next ('>') button not found on Parivahan page." };
    }

    nextBtn.click();
    const start = Date.now();
    let scan = scanVahanPage();
    while (Date.now() - start < 6000) {
      await new Promise((r) => setTimeout(r, 450));
      await waitForPrimeFacesIdle(1500);
      scan = scanVahanPage();
      if (!prevStep || (scan.wizard?.stepLabel && scan.wizard.stepLabel !== prevStep)) {
        return { ok: true, changed: true, scan };
      }
    }
    return { ok: true, changed: false, scan };
  }

  const SUBCAT_KEYWORDS = {
    light: ["electricity", "light", "power", "mseb", "msedcl", "utility"],
    rent: ["rent", "rental", "lease", "leave and license"],
    passport: ["passport"],
    voter: ["voter", "epic", "election"],
    aadhaar: ["aadhaar", "aadhar", "uid"],
    pan: ["pan", "permanent account"],
    form60: ["form 60", "form-60", "form60"],
    form20_1: ["form 20", "pg 1", "page 1", "part 1", "application for registration"],
    form20_2: ["form 20", "pg 2", "page 2", "part 2"],
    form20_3: ["form 20", "pg 3", "page 3", "part 3"],
    form20_4: ["form 20", "pg 4", "page 4", "part 4"],
    form21: ["form 21", "sale certificate"],
    form22: ["form 22", "road worthiness"],
    invoice: ["invoice", "tax bill", "bill"],
    chassis: ["chassis", "pencil", "frame", "vin"],
    chassis_print: ["chassis", "pencil", "frame", "vin"],
    vehicle_photo: ["vehicle photo", "bike photo", "photo"],
    dc: ["disclaimer", "declaration", "dc", "delivery challan"],
    csd: ["csd", "defence", "defense", "canteen", "service"],
    corp: ["gst", "corporate", "company", "certificate"],
    bh_company_id: ["company", "employee", "id card", "corporate"],
    bh_salary_slips: ["salary", "pay slip", "form 60", "working"],
    prop_tax: ["property tax", "tax receipt"],
  };

  async function autoSelectDropdownForDoc(docKey, docCategory) {
    const selects = Array.from(document.querySelectorAll("select")).filter((s) => {
      if (s.offsetParent === null || s.disabled) return false;
      const meta = `${s.id} ${s.name}`.toLowerCase();
      if (meta.includes("dsc") || meta.includes("cert") || meta.includes("sign")) return false;
      return true;
    });

    const key = String(docKey || "").toLowerCase();
    if (selects.length === 0) {
      return { ok: true, selected: false, reason: "No dropdown on page" };
    }

    // Strict: if we have explicit keywords for docKey, NEVER mix in noisy category words
    // (e.g. "13. Light Bill (Own / Rented)" contains "rented" which must NEVER match Rent Agreement!)
    const kws = SUBCAT_KEYWORDS[key]
      ? SUBCAT_KEYWORDS[key]
      : String(docCategory || "")
          .replace(/^\d+\.\s*/, "")
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 3 && !["own", "rented", "opt", "all", "and", "for", "the"].includes(w));

    let changedAny = false;
    const picked = [];

    for (const sel of selects) {
      const opts = Array.from(sel.options || []).map((o, idx) => ({
        idx,
        value: o.value,
        text: (o.text || "").trim(),
        lower: (o.text || "").trim().toLowerCase(),
      }));
      const realOpts = opts.filter(
        (o) =>
          o.value !== "" &&
          o.value !== "-1" &&
          o.value !== "0" &&
          !/^(select|--\s*select|choose|please select)/i.test(o.text)
      );
      if (realOpts.length === 0) continue;

      // Skip if user/Parivahan already selected a valid option
      const cur = opts[sel.selectedIndex];
      const alreadyPicked =
        cur &&
        cur.value !== "" &&
        cur.value !== "-1" &&
        cur.value !== "0" &&
        !/^(select|--\s*select|choose|please select)/i.test(cur.text);
      if (alreadyPicked) continue;

      let best = null;
      if (realOpts.length === 1) {
        best = realOpts[0];
      } else {
        let bestScore = 0;
        for (const o of realOpts) {
          let score = 0;
          for (const kw of kws) {
            if (o.lower.includes(kw)) score += kw.length;
          }
          if (score > bestScore) {
            bestScore = score;
            best = o;
          }
        }
      }

      if (best) {
        sel.selectedIndex = best.idx;
        sel.value = best.value;
        sel.dispatchEvent(new Event("input", { bubbles: true }));
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        changedAny = true;
        picked.push(best.text);
      }
    }

    if (changedAny) {
      await waitForPrimeFacesIdle(3500);
      await new Promise((r) => setTimeout(r, 250));
    }

    return { ok: true, selected: changedAny, picked };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return false;
    if (msg.type === "VAHAN_STATUS_PILL") {
      showPageStatusPill(msg.text || "", msg.kind || "info", Number(msg.autoHideMs) || 0);
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === "VAHAN_SCAN") {
      sendResponse(scanVahanPage());
      return true;
    }
    if (msg.type === "VAHAN_SELECT_DROPDOWN") {
      autoSelectDropdownForDoc(msg.docKey || "", msg.docCategory || "").then(sendResponse);
      return true;
    }
    if (msg.type === "VAHAN_INJECT_FILE") {
      sendResponse(injectFileIntoSlot(msg.slotIndex, msg.base64, msg.fileName, msg.mimeType));
      return true;
    }
    if (msg.type === "VAHAN_CLICK_UPLOAD") {
      clickUploadAndCheck().then(sendResponse);
      return true;
    }
    if (msg.type === "VAHAN_CLICK_NEXT") {
      clickNextPage(msg.prevStep || "").then(sendResponse);
      return true;
    }
    if (msg.type === "VAHAN_AUTOFILL") {
      waitForPrimeFacesIdle(1200).then(() => {
        sendResponse(autoFillFields(msg.booking));
      });
      return true;
    }
    return false;
  });
})();
