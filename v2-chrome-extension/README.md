# Yash Honda · Vahan RTO Assistant V2 (Chrome Extension MV3)

Side Panel Chrome extension connected to **Yash Honda Booking System V2** (`https://yash-honda-booking-v2.vercel.app` / `http://localhost:7193`) and `parivahan.gov.in`.

## V2 Features
- **Live V2 CRM & Pre-Flight API Sync:** Connects to `/api/v2/extension/preflight` for Green/Red readiness checks.
- **Green / Red Summary Checklist:** Verifies Accounts `"OK for Passing"` (mandatory hard gate), all mandatory RTO documents (`Booking Form`, `Aadhaar`, `PAN`, `Invoice`, `Insurance`, `Form 21`, `Form 22`, `IC`), `≤ 300 KB` compression, Parivahan filename nomenclature, scan legibility / AI OCR status, and DSC readiness.
- **1-Click Field Auto-Fill & `DataTransfer` Injection:** Fills visible Vahan fields and injects compressed documents directly into PrimeFaces/JSF `<input type="file">` slots after manual CAPTCHA/OTP/DSC steps.

## How to Load in Chrome
1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this `vahan-chrome-extension` folder.
4. Sign in to `https://yash-honda-booking-system.vercel.app` in Chrome, open `parivahan.gov.in` in another tab, and click the **Yash Honda · Vahan** extension icon to open the Side Panel.
