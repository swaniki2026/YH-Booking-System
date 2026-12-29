# Yash Honda · Vahan RTO Assistant (Chrome Extension MV3)

Side Panel Chrome extension (Theme 3: Editorial Micro-Bento) that connects directly to the **Yash Honda Booking System** CRM and assists RTO staff on `parivahan.gov.in`.

## Features
- **Live CRM Sync:** Authenticates automatically via your active Chrome session on `https://yash-honda-booking-system.vercel.app`.
- **4-Point Pre-Flight Gate:** Verifies all 6 mandatory RTO documents (`Form 21`, `Sales invoice`, `Insurance`, `Aadhaar / identity proof`, `PAN card`, `Chassis pencil print`) are uploaded, approved, Parivahan-named, and `≤ 300 KB` before batch injection.
- **DSC Readiness Check:** Probes local DSC signer ports and checks the Parivahan DOM for DSC warnings, plus a pre-flight operator confirmation.
- **1-Click Field Auto-Fill & Copy:** Fills visible Vahan fields (Applicant Name, Father's Name, Mobile, Address, PIN, Full Chassis VIN, Financier) while keeping CAPTCHA, OTP, and USB DSC signing manual.
- **1-Click `DataTransfer` PDF Injection:** Injects compressed documents directly into PrimeFaces/JSF `<input type="file">` slots without manual downloads.
- **2-Way CRM Sync:** Saves the RTO Passing Number & Date directly back to Yash Honda CRM.

## How to Load in Chrome
1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this `vahan-chrome-extension` folder.
4. Sign in to `https://yash-honda-booking-system.vercel.app` in Chrome, open `parivahan.gov.in` in another tab, and click the **Yash Honda · Vahan** extension icon to open the Side Panel.
