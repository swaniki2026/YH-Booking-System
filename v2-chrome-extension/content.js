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
      url: window.location.href,
      slots,
      fillableCount: textInputs.length,
      dsc: detectDscInDom(),
    };
  }

  function injectFileIntoSlot(slotIndex, base64, fileName, mimeType) {
    const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
    const target = fileInputs[slotIndex];
    if (!target) return { ok: false, error: "File input slot not found on page. Click Scan Slots." };

    const bytes = base64ToUint8Array(base64);
    const file = new File([bytes], fileName, { type: mimeType || "application/pdf" });
    const dt = new DataTransfer();
    dt.items.add(file);
    target.files = dt.files;

    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));
    target.dispatchEvent(new Event("blur", { bubbles: true }));

    const row = target.closest("tr,div");
    if (row) {
      const prev = row.style.outline;
      row.style.outline = "2px solid #059669";
      setTimeout(() => { row.style.outline = prev; }, 1800);
    }
    return { ok: true, fileName };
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
      { keys: ["pin", "pincode", "postal"], value: booking.pincode || "" },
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

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return false;
    if (msg.type === "VAHAN_SCAN") {
      sendResponse(scanVahanPage());
      return true;
    }
    if (msg.type === "VAHAN_INJECT_FILE") {
      sendResponse(injectFileIntoSlot(msg.slotIndex, msg.base64, msg.fileName, msg.mimeType));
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
