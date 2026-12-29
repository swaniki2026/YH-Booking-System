# Swaniki · PariVahan RTO Assistant (v3.2.1)

Internal dealership browser extension (Firefox Sidebar / Chrome & Edge Side Panel) for preparing, verifying, and injecting vehicle registration documents into the **Parivahan Vahan 4.0** portal.

## Privacy & Data Collection
- **Data Collection:** `none` — this extension does not collect, sell, track, or transmit personal browsing data to any third party.
- It only communicates with the dealership's own CRM (`yhbs.swaniki.com` / `yash-honda-booking-system.vercel.app`), Supabase Storage (signed PDF links), and `parivahan.gov.in` when explicitly clicked by authorized staff.

## Changelog (What's New in Every Version)

### v3.2.1 (Current)
- **Default CRM Domain:** Switched default CRM URL to **`https://yhbs.swaniki.com`** (with `yash-honda-booking-system.vercel.app` kept in permissions as a backup alias).

### v3.2.0
- **In-App "What's New" Banner:** Shows once after installing or updating, with a **Dismiss ×** button and **Got it** button that hides it until the next version.
- **In-App "What's New" Screen:** Full version-by-version changelog accessible anytime from **`v3.2.0 · What's new`** in the footer.
- **In-App "How to Use" Guide:** Step-by-step 5-step walkthrough, Quick Fixes FAQ, and a ready-made slot for a 60-second training video — accessible anytime from **`? How to use`** in the footer.

### v3.1.2
- **Smart Auto-Dropdown Selection:** Automatically picks the matching Sub-Category / Document dropdown option on Parivahan (e.g., `Electricity Bill`, `Rent Agreement`, `Passport`, `Voter ID`, `Aadhaar`, `PAN`, `Form 60`, `Disclaimer`) before injecting the PDF. Skips dropdowns already selected and safely ignores DSC dropdowns.
- **Version Notes Updated:** Complete version-by-version changelog added directly inside the package.

### v3.1.1
- **Fixed Auto-Run All (1–14):** Fixed missing `ok: true` response in `scanVahanPage()` that stopped Auto-Run on page 1.
- **Slow Parivahan Timeout Fix:** Increased tab communication timeout from `6s` to `15s` so slow PrimeFaces uploads never abort early.
- **Form 20 Slot Fallback:** Maps Slot `1` to **Form 20 Pg 3** and Slot `10` to **Form 20 Pg 1** even when Parivahan omits the page number.
- **Pre-Flight + DSC Safety Gate:** Auto-Run now verifies Pre-Flight readiness and the USB DSC checkbox before starting.
- **Polish:** Updated footer version, browser-neutral text, and cleared caches on Settings Save & Test.

### v3.1.0
- **Auto-Run All (1–14) + Stop Runner:** One-click loop that scans each Parivahan upload page, injects the matched PDF, clicks **+ Upload Document**, checks for visible Parivahan errors, and clicks **Next (`>`)**.
- **Updated Default CRM URL:** Switched default CRM URL to `https://yash-honda-booking-system.vercel.app`.
- **Clean Host Permissions:** Trimmed strictly to `yhbs.swaniki.com`, `yash-honda-booking-system.vercel.app`, `*.supabase.co`, and `*.parivahan.gov.in`.
- **Live Refresh Fix:** Added cache-busting `?t=` timestamp, cache clearing, and `"Refreshing…"` feedback.

### v3.0.2
- Added **`yhbs.swaniki.com`** custom domain support and updated manifest permissions.

### v3.0.1
- **Mozilla Security Hardening:** Replaced every `innerHTML` assignment in `sidepanel.js` with safe DOM creation (`createElement` / `textContent` / `replaceChildren`) — zero unsafe HTML warnings.
- **Renamed Branding & Icons:** Standardized to **Swaniki · PariVahan RTO Assistant** with icons (`16`, `32`, `48`, `128`, `svg`) and `<link rel="icon">` favicons.
- **14-Slot Parivahan Matcher:** Matches Form 20 Pg 1/2/3/4, DC (Disclaimer), Form 22, PAN, Vehicle Photo, Invoice, Chassis Photo / Pencil Print, Form 21, Form 60 (Company/BH), Light Bill / Rent Agreement / Property Tax Receipt, and Aadhaar. Skips Insurance (not uploaded on Parivahan).
- **Strict 200 KB Enforcement:** Automatically blocks injection with a red warning if any document exceeds Parivahan's 200 KB limit.
- **Firefox Compatibility:** Added `browser_specific_settings.gecko.data_collection_permissions: { required: ["none"] }` and clean `DataTransfer` injection.
