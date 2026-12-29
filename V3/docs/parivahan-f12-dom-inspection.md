# Parivahan Vahan 4.0 — Read-Only F12 DOM Inspection Steps

Use this **only** on an active dealership Firefox/Chrome tab open to `form_documents_upload.xhtml` (`vahan.parivahan.gov.in`).
This script is **100% read-only** — it does **not** click, modify, or submit anything.

## Steps
1. Open the booking's **Document Upload** page on Parivahan (`Document (1 of 14)`).
2. Press **`F12`** → click the **Console** tab.
3. Paste the snippet below and press **`Enter`**.
4. Right-click the output → **Copy Object** (or screenshot it) and share it back so we can lock in exact Parivahan selectors with zero guessing.

## Read-Only Snippet
```js
(() => {
  const step = (document.body.innerText.match(/Document\s*\(\s*\d+\s*of\s*\d+\s*\)/i) || [""])[0];
  const fileInputs = [...document.querySelectorAll('input[type="file"]')].map((el, i) => ({
    i, id: el.id, name: el.name, accept: el.accept, class: el.className,
    hidden: el.offsetParent === null,
    parentCls: el.parentElement?.className || ""
  }));
  const selects = [...document.querySelectorAll("select")].filter(s => s.offsetParent !== null).map(s => ({
    id: s.id, name: s.name,
    selected: s.options[s.selectedIndex]?.text?.trim(),
    optionCount: s.options.length
  }));
  const buttons = [...document.querySelectorAll('button, input[type="submit"], input[type="button"], a, span[role="button"], .ui-button')]
    .filter(el => el.offsetParent !== null && /upload|modify|next|prev|submit|sign/i.test((el.innerText || el.value || el.title || "").trim()))
    .map(el => ({
      tag: el.tagName, id: el.id, cls: el.className,
      text: (el.innerText || el.value || el.title || "").replace(/\s+/g, " ").trim().slice(0, 50)
    }));
  const out = { url: location.href, step, fileInputs, selects, buttons };
  console.log(JSON.stringify(out, null, 2));
  return out;
})();
```
