// Firefox MV3: toggle the Sidebar when the toolbar button is clicked
const extAction = typeof browser !== "undefined" ? browser.action : chrome.action;
const extSidebar = typeof browser !== "undefined" ? browser.sidebarAction : null;

if (extAction && extSidebar && extSidebar.toggle) {
  extAction.onClicked.addListener(() => {
    try {
      extSidebar.toggle();
    } catch (_err) {
      // Ignore if sidebar toggle is unavailable in this context
    }
  });
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === "FETCH_CRM_JSON") {
    fetch(message.url, { credentials: "include" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        sendResponse({ ok: res.ok, status: res.status, data });
      })
      .catch((err) => {
        sendResponse({ ok: false, status: 0, error: err?.message || "Network error" });
      });
    return true;
  }

  if (message.type === "POST_CRM_JSON") {
    fetch(message.url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message.body || {}),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        sendResponse({ ok: res.ok, status: res.status, data });
      })
      .catch((err) => {
        sendResponse({ ok: false, status: 0, error: err?.message || "Network error" });
      });
    return true;
  }

  if (message.type === "FETCH_DOC_BASE64") {
    fetch(message.url)
      .then(async (res) => {
        if (!res.ok) {
          sendResponse({ ok: false, error: `HTTP ${res.status}` });
          return;
        }
        const buffer = await res.arrayBuffer();
        sendResponse({
          ok: true,
          base64: arrayBufferToBase64(buffer),
          mimeType: res.headers.get("content-type") || message.mimeType || "application/pdf",
        });
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err?.message || "Failed to fetch document" });
      });
    return true;
  }

  if (message.type === "CHECK_DSC_SIGNER") {
    const probes = [
      "https://127.0.0.1:8080/",
      "http://127.0.0.1:8080/",
      "https://127.0.0.1:1585/",
      "http://127.0.0.1:1585/",
      "http://localhost:8080/",
    ];
    Promise.any(
      probes.map(async (probeUrl) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 500);
        try {
          await fetch(probeUrl, { method: "GET", mode: "no-cors", signal: controller.signal });
          clearTimeout(timer);
          return probeUrl;
        } catch (err) {
          clearTimeout(timer);
          throw err;
        }
      })
    )
      .then((endpoint) => sendResponse({ ok: true, reachable: true, endpoint }))
      .catch(() => sendResponse({ ok: true, reachable: false }));
    return true;
  }

  return false;
});
