# Yash Honda Booking System — V3 (Clean Package)

This `V3/` folder contains **only the clean, production source code** for all 3 parts of the platform (no `node_modules`, `.next`, or legacy v1/v2 build files):

1. **`webapp/`** — **Desktop Cockpit + Phone Assist Mobile Webapp** (Next.js 16 + Supabase)
   - **Desktop Cockpit (`/`)**: Mock 6A layout, dynamic Booking-Type Document Vault (`Normal` / `Defence (CSD)` / `Corporate` / `Exchange`), Enquiry CRM Model Master + CSD placeholder, CD Accessories (`FOC`), unlimited Receipts Ledger (`JV` / `Cheque`), Approvals/Tax/HSRP, inline `pdfjs-dist` Document Viewer with zoom + `←`/`→` navigation, and AI Guardian.
   - **Phone Assist Mobile Webapp (`/capture`)**: QR / WhatsApp Magic Link (6h / 9:00 PM IST expiry), 2-button Home (`Take Photo` / `Upload File`), Option 1 auto-edge + 4-corner touch cropper, multi-page Front+Back merging into `<= 300 KB` PDF, and 70/30 tagger.
   - **Database Schema**: `webapp/supabase/v2_schema.sql`

2. **`chrome-extension/`** — **Vahan RTO Assist Chrome Extension (MV3)**
   - Pre-configured for `https://yash-honda-booking-v3.vercel.app`.
   - Load unpacked in `chrome://extensions` (Developer mode ON → Load unpacked → select `V3/chrome-extension`), or use `V3/yash-honda-rto-extension-v3.zip`.

3. **`docs/`** — **Architecture, PRD & Implementation Plan**
   - `implementation_plan.md`
   - `Yash_Honda_Booking_Delivery_PRD_BRD_Design_System_Master_Prompt.md`

## Local Setup (Port `7193`)
```bash
cd V3/webapp
npm install
npm run dev
```
Then open `http://localhost:7193` (Desktop) or `http://localhost:7193/capture` (Mobile).
