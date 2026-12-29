# Yash Honda Booking System V2 — Implementation Plan (Rev 2)

> [!NOTE]
> **Planning Mode Active:** No application files will be edited until you confirm you are 100% happy with all logic and tell us to start building.

---

## 1. End-to-End 3-Part Architecture

```mermaid
flowchart LR
  subgraph Phone["1. Phone Assist (/capture?t=TOKEN)"]
    P1["Top 80%: Camera / WhatsApp / Gallery Preview"]
    P2["Client-Side: Compress + Wrap as PDF <= 300 KB"]
    P3["Bottom 20%: Tap Doc Type (Passport, Aadhaar, Form 20...)"]
    P1 --> P2 --> P3
  end

  subgraph Backend["Shared Backend (Supabase + Next.js API)"]
    TOK["Capture Token Check<br/>(Expires in 6h OR 9:00 PM IST)"]
    AI["AI OCR & Guardian<br/>(/api/v2/ai/analyze-doc)"]
    SB[("Supabase Storage (v2-documents <= 300 KB)<br/>+ v2_bookings + Realtime")]
  end

  subgraph Desktop["2. Desktop Cockpit (v2-crm)"]
    QR["Show QR Code / Copy WhatsApp Magic Link"]
    COCKPIT["Customer & Vehicle | Pricing & CD Acc | Receipts | Vault"]
    MGR["Manager Override Gate (for Mandatory Doc Warnings)"]
  end

  subgraph Ext["3. RTO Assist Extension"]
    VAH["Parivahan Vahan 4.0<br/>Auto-fill + <= 300 KB PDF Injection"]
  end

  QR -.->|"Scan on screen or WhatsApp"| Phone
  P3 --> TOK --> AI --> SB
  SB <-->|"Live Realtime Sync"| COCKPIT
  MGR --> COCKPIT
  COCKPIT -->|"Ready for RTO Signal"| Ext --> VAH
```

---

## 2. Phone Assist Feeder App (`/capture`) — Deep Dive

### A. How the QR Code & Magic Link Work (No Password Needed)
1. **Where the QR comes from:** Inside the Desktop Cockpit, every booking has a **"Phone Assist (QR / Link)"** button. Clicking it asks the server to create a random, one-booking **Capture Token** (stored in Supabase or signed with HMAC) that automatically expires **after 6 hours OR at 9:00 PM IST the same day (whichever comes first)**.
2. **Two ways to open it on the phone:**
   - **Way 1 — Scan QR right off the Desktop monitor:** The popup shows a QR code on your computer screen. The sales rep points their phone camera at the screen, taps the link, and Phone Assist opens already locked to that customer (no login, no searching).
   - **Way 2 — Send Magic Link via WhatsApp:** Right below the QR code is a **"Send via WhatsApp / Copy Link"** button. Clicking it opens WhatsApp Web or copies the short link (`https://<your-crm>.vercel.app/capture?t=<token>`) so you can send it to the sales rep's phone (or even to the customer).
3. **Safety:** Once 6 hours pass or 9:00 PM IST hits (or if you click "Revoke Link" on Desktop), the link stops working automatically.

### B. Automatic Photo → PDF (≤ 300 KB) Conversion Pipeline
Parivahan Vahan strictly requires documents to be **≤ 300 KB** (and prefers clean PDFs). Doing this **on the phone before uploading** makes uploads fast on 4G and guarantees `v2-documents` (307,200-byte limit) never rejects a file:

1. **Step 1 — Image Normalization (Canvas):** When the rep takes a photo or picks a WhatsApp image, a lightweight client-side helper (`src/lib/pdf-packager.ts`) draws it onto an `<canvas>` (max width/height `1600px`, white background) and exports a crisp JPEG.
2. **Step 2 — Binary PDF Wrapping:** A tiny zero-bloat PDF builder embeds that JPEG directly into a valid **PDF 1.4** single-page document (`%PDF-1.4 ... /Subtype /Image /Filter /DCTDecode ... %%EOF`). Wrapping a JPEG in PDF adds only ~600 bytes of overhead!
3. **Step 3 — Size Guarantee Loop:** If `pdfBlob.size > 295 KB`, the loop automatically lowers JPEG quality (`0.82 → 0.72 → 0.62 → 0.52`) and scales down dimensions slightly until the final `.pdf` is **strictly ≤ 295 KB**.
4. **Step 4 — Auto-Naming & Folder Tagging:** Because the Capture Token already knows the booking (`MONTH`, `CHASSIS4`, `CUSTOMER_NAME`), the file is automatically saved to:
   `MONTH_IV_CHASSIS4_CUSTOMERNAME/<DOC_KEY>_<CHASSIS>.pdf` (e.g., `DEC_IV_0041_KAJAL_BHALERAO/PASSPORT_ME4JC85NJTG320041.pdf`).

### C. The 80% / 20% Mobile Screen Layout
- **Top 80% of Screen:**
  - Large camera / file preview area with **Take Photo** & **Upload from Gallery / WhatsApp** buttons.
  - Shows live PDF badge: `PDF Ready · 186 KB ✓` and AI legibility status.
- **Bottom 20% of Screen:**
  - Quick-tap scrollable strip of document pills (`Aadhaar`, `PAN`, `Passport`, `Voter ID`, `Light Bill`, `Rent Agr`, `CSD ID`, `Index 2`, `Form 20 - Pg 1`, `Form 20 - Pg 3`, `Invoice`, `Insurance`, `Form 21`, `DC`, `Form 22`, `IC`, `Tax Receipt`, `HSRP Pic`), color-coded **Red** (missing required), **Green** (uploaded), **Orange** (optional).
  - **1-Tap Automatic Flow:** Rep snaps photo → AI suggests/highlights the detected doc pill in the bottom 20% (or rep taps any pill, e.g., `Passport`) → instantly converts to `≤ 300 KB` PDF, tags the customer, names the file, uploads to Supabase, and updates the Desktop Cockpit live.

---

## 3. Desktop Cockpit, CD Accessories & CSD Vehicle Master

### Proposed Changes

#### [MODIFY] `v2-crm/src/lib/model-master.ts` & `v2-crm/src/app/api/v2/models/route.ts`
- Keep Honda Master DB (`Honda_2Wheeler_Master_Database.xlsx`) **only as reference for Models/Variants/Colors/Division (`RedWing` / `BigWing` / `EV`)** — **do NOT import its 386 accessories**.
- Add **`csdExShowroom`** (numeric) to each model/variant in `v2_model_master` (and Admin Panel model editor).
- When Booking Type = **`Defence (CSD)`**:
  - Auto-populate `Ex-Showroom` from `csdExShowroom` (if set, else editable).
  - Auto-tick **`BH`** passing.
  - Mark **`CSD ID`** as **Mandatory (Red)** in the Document Vault.
  - All other pricing rows (RTO, Insurance, HP, Accessories, Gear, EW, RSA, Srv) behave identically.

#### [MODIFY] `v2-crm/src/components/V2Cockpit.tsx`
- **Header:** Add **`NB` (+ New Booking)** button in the red header bar to the left of the search box; shift search box slightly right with default placeholder **`Search for customer or phone number`**.
- **Top-Left & Middle (Side-by-Side Editable Boxes):**
  - **Customer Details:** CD form top-left fields + `Booking Type` (`Normal` / `Defence (CSD)` / `Corporate` / `Exchange`), `Branch`, `Sales Rep`.
  - **Vehicle Details:** CD form top-right fields + **`HP with`** (text box) + Passing Type ticks (**`MH-12`**, **`BH`**, **`MH-14`**, **`Other`** + text input when `Other` is selected).
- **Scrollable On-Road Pricing + CD Accessories:**
  - Stick strictly to the **CD Form Accessories list** (4 Standard + 19 Optional) in compact typography with **Tick Box**, **₹ Value**, and **`FOC`** toggle (`FOC` items add `₹0` to On-Road Total).
- **Scrollable Unlimited Receipts Ledger:**
  - Remove the 5-receipt cap; scrollable after ~5 rows.
  - Modes: `Cash`, `UPI`, `Card`, `Financier`, **`JV`**, **`Cheque`**.
  - Retain all 4 actions per row: **Upload**, **View**, **Download**, **Delete**.

#### [MODIFY] `v2-crm/src/components/DocumentVault.tsx` & `v2-crm/src/components/ApprovalsPanel.tsx`
- **Full-Height Right Column (Scrollable):**
  - **Top RTO Readiness Banner:** Green (`READY FOR RTO`) / Red (`NOT READY FOR RTO`) with counts: **Total Docs**, **Required for RTO**, **Mandatory Ready (`X / Y`)**.
  - **Folder Path:** `MONTH_IV_CHASSIS4_CUSTOMERNAME/`.
  - **Updated Doc List:** Remove `Booking Form`; add `Form 20 - Pg 1`, `Form 20 - Pg 3`, `Index 2`, `CSD ID`, `Passport`, `Voter ID`.
  - **Remove Nomenclature Input Box;** show **File Size Badge** (Green `≤ 300 KB`, Red `> 300 KB`).
  - **Darker Full-Row Coloring:** Darker **Green** (Required & Uploaded), Darker **Orange** (Optional), Darker **Red** (Required & Missing), keeping **Upload / View / Download / Delete** on every row.

---

## 4. Smart KYC OCR, AI Guardian Warnings & Manager Approval Gate

#### [MODIFY] `v2-crm/src/app/api/v2/ai/analyze-doc/route.ts` & `[NEW] v2-crm/src/lib/ai-guardian.ts`
- **Smart Address Proof Logic:**
  - Extracts Name, PIN, and full Address from `Aadhaar`, `Voter ID`, `Light Bill`, `Passport`, `Rent Agr`, `Index 2`.
  - If **Aadhaar address matches** a second proof (`Voter ID` / `Light Bill` / `Passport`), KYC address requirement is satisfied (remaining address docs stay **Orange/Optional**).
  - If **Aadhaar address differs** from current address, system requires **2 matching current-address proofs** (e.g., `Light Bill` + `Rent Agr` or `Index 2`) and turns them **Red/Required**.
- **AI Guardian Warning & Manager Gate Rule:**
  - **Non-mandatory / informational issues** (e.g., minor pricing note, optional doc warning) → show a **Warning Banner** so staff are aware and can handle it.
  - **Warnings on Mandatory RTO Documents** (e.g., blurry mandatory Aadhaar, address mismatch on mandatory KYC, chassis/name mismatch on Invoice / Form 21 / Form 22 / IC / CSD ID) → show an **Alert Badge** AND **require Manager Approval** (`managerWarningOverrideBy` + timestamp in `v2_bookings.payload`) before the Green **"Ready for RTO"** signal and **`Ok for Passing`** can be unlocked.

---

## 5. Verification Plan (Once Approved to Build)
- **Automated Checks:** `npm run lint` and `npm run build` inside `v2-crm` + Playwright E2E test covering: Desktop Cockpit booking creation → QR/Magic Link `/capture?t=...` upload of a >1 MB photo auto-converted to `<= 300 KB` PDF → Realtime appearance in Document Vault → AI warning + Manager override → RTO Extension preflight green state.
- **Manual Verification:** Scan QR on phone, snap a photo of a sample doc, verify `≤ 300 KB` PDF arrives in Desktop Cockpit under `MONTH_IV_CHASSIS4_NAME/` within ~2 seconds.
