# BigWing Honda Meeting Notes & Action Plan — 22 Dec 2026

**Source Recording:** `V3/meeting notes BigWing 22 dec.mp3` (1 hr 49 min 48 sec — fully reviewed)
**Reference Sheets:** `bigwing_honda_notes_22_dec.pdf` (2 handwritten pages)
**Live App:** https://yash-honda-booking-v3.vercel.app

---

## 1. Confirmed Answers (From You & BigWing Senior Call)

1. **Insurance is NOT uploaded** on the Parivahan portal.
2. **Parivahan Slots 11 & 12** are **blank / optional** open slots for extra pages that don't have a dedicated slot (e.g., extra light bill / rent agreement pages).
3. **`IC` (Inspection Certificate) is removed completely** and replaced with **`Form 60` (`Form 60 for Company`)** — confirmed live on the phone call with BigWing's senior at `96:00–98:20`.
4. **`Form 60` is mandatory only for Company/Corporate & BH Passing** (optional for Normal bookings).
5. **Rename `Delivery Challan (DC)` → `Disclaimer (DC)`.**
6. **File size limit is strictly `< 200 KB`** (confirmed by BigWing and Parivahan).
7. **Firefox is the primary browser** for BigWing's Parivahan portal login (Chrome failed with login error on their system).

---

## 2. Official Parivahan 14-Page Upload Order

When we update the Document Vault docket order, it should follow this exact sequence:

| Slot | Document | Rule |
|---:|---|---|
| 1 | **Form 20 – Page 1** | Mandatory |
| 2 | **Disclaimer (DC)** | Mandatory *(renamed from Delivery Challan)* |
| 3 | **Form 22** | Mandatory |
| 4 | **PAN Card** | Mandatory |
| 5 | **Vehicle Photo** | Mandatory *(new slot)* |
| 6 | **Invoice** | Mandatory |
| 7 | **Chassis Photo / Pencil Print** | Mandatory *(photo or pencil print both accepted)* |
| 8 | **Form 21** | Mandatory |
| 9 | **Form 60 for Company** | Mandatory for **Company / BH** only; optional for Normal |
| 10 | **Form 20 – Page 3** | Mandatory *(separate from Page 1)* |
| 11 | **Open / Extra Page** | Optional |
| 12 | **Open / Extra Page** | Optional |
| 13 | **Address Proof (Present)** | Own: **Light Bill** · Rented: **Rent Agreement + Rented Light Bill** · Alternatives: Passport, Electric Bill, Voter ID, Index-2, Property Tax Receipt |
| 14 | **Aadhaar Card** | Mandatory *(merge front + back into 1 PDF under 200 KB)* |

*Optional / Future-proof capability confirmed at `67:00–70:15`: keep **Form 20 – Page 2 / Page 4** available as optional slots so BH or multi-page cases work without needing a code change later.*

---

## 3. Documents Needed by Booking Scenario

- **Normal / Company Passing:** PAN (or Form 60/61), Aadhaar, Light Bill (own) *or* Rent Agreement + Rented Light Bill (rented). Alternatives: Voter ID, Passport, Index-2, **Property Tax Receipt** *(new)*.
- **CSD (Defence) Passing:** PAN, Aadhaar, **Service Letter/Certificate**, **Grocery Card (Canteen Card)**, **Salary Slip**, **Allotment Letter**. *(No Light Bill needed because Service Letter carries permanent + current address.)*
- **BH Passing:** PAN, Aadhaar, **Company ID**, **Form 60** *(work certificate)*, **Salary Slip – Last 3 Months (3 pages)**, Rent Agreement, Rented Light Bill.

---

## 4. Real Approval Workflow (Currently Backwards!)

BigWing walked through the exact order (`87:40–90:30`):

1. **Sales Executive** fills booking details, accessories, RTO/insurance & creates booking.
2. **Accounts Staff** records payments & attaches payment receipts.
3. **Step 1 Approval — `Accounts OK for Passing`** *(Accounts Manager / Babbe Sir)* verifies full payment first.
4. **Step 2 Approval — `OK for Passing`** *(Back Office / RTO Executive — Sakshi)* runs Parivahan passing & marks OK after RTO completion.
5. **Post-Passing — `HSRP / Number Plate`** happens *after* tax payment.

---

## 5. Key Updates To Make Next

### A. Document Vault & Booking Form (`V3/webapp`)
- [ ] Reorder Document Vault checklist to match **Parivahan Slots 1–14** above.
- [ ] Add **Vehicle Photo** slot (Slot 5) and separate **Form 20 – Page 1** (Slot 1) and **Form 20 – Page 3** (Slot 10).
- [ ] Keep **Form 20 – Page 2 / Page 4** as optional upload slots.
- [ ] Add **Property Tax Receipt** and **Rent Agreement + Rented Light Bill** highlighting when customer is on rent / out-of-state.
- [ ] Add scenario-based mandatory checklists for **Normal / Company**, **CSD (Defence)**, and **BH Passing**.
- [ ] **Swap approval order:** `Accounts OK for Passing` first → `Back Office OK for Passing` second.
- [ ] Auto-capture **Accounts Approver ID** from the logged-in account instead of manual typing.
- [ ] Add **model search/autocomplete** on New Booking page.
- [ ] Put **Cash / Finance selector** directly on New Booking page (do **not** auto-add ₹500 Hypothecation for Cash!).
- [ ] Make **PAN** and **Email** optional at initial booking creation (Nominee is filled at RTO passing time).
- [ ] Keep **Chassis Number** editable (for swaps/cancellations).
- [ ] Add a dedicated **Discount** field (separate from accessory unit prices) and a **Download** button on uploaded payment receipts.
- [ ] Keep editing permissions role-clean (Sales edits booking fields; Back Office focuses on docs & RTO passing).

### B. Mobile Assist (`/capture`)
- [x] Move black file-size popup off the Upload button *(already fixed & deployed)*.
- [x] Enforce PDF compression `≤ 185–190 KB` *(already fixed & deployed)*.
- [ ] Add **`R1, R2, R3...` Payment Receipt uploads** directly inside the QR Mobile Assist flow.
- [ ] Add **90° Rotate** button during crop/review.
- [ ] Add **`Other`**, **`Passport`**, **`Rent Agreement`**, **`Property Tax Receipt`**, and **`Vehicle Photo`** quick tags.
- [ ] Make **Front + Back → 1 PDF** merging obvious for **Aadhaar Card** (and multi-page scans).

### C. Firefox & Chrome Extensions
- [x] Fixed `Symbol.iterator` Xray error, added race-condition guard, caching, `< 200 KB` red block, and 1-by-1 wizard matcher *(already built)*.
- [ ] Update wizard matcher in `content.js` & `sidepanel.js` to match the exact **14-slot BigWing order** (including **Vehicle Photo** Slot 5, **Form 20 – Pg 3** Slot 10, **Address Proof** Slot 13, **Aadhaar** Slot 14, and skipping Insurance).
- [ ] Provide a simple **How to Extract ZIP (don't open in PDF viewer)** note when handing over the Firefox extension package.

### D. Model Master Pricing & Accessories Decision
- `CB350CSE` (`CB350 C Special Edition`) pricing mentioned live (`10:40–11:10`): Ex-Showroom `₹2,04,700`, Insurance `₹14,708`, Individual RTO `₹25,655`.
- **Accessories scope (decided 22 Dec):** Do **NOT** import BigWing's 300+ accessories Excel sheet. Keep only the **CD-form Standard Accessories** *(Plate Bracket, Leg Guard, Engine Guard, etc.)* and **CD-form Optional Accessories**, plus **Riding Gear, Extended Warranty (EW), RSA, Service Charges, and Cash Discount**.

---

## 6. Already Fixed Earlier Today (22 Dec)
- Nikhil Gore (`DEC-0596-GORE`) reverting & slow loading → fixed (`PATCH` approvals, stripped 3.59 MB base64 from Supabase, `bom1` region pin, batched signed URLs).
- Mobile Assist toast covering Upload button → moved to top of screen.
- PDF compression lowered to `≤ 185 KB` & extensions block files `> 200 KB`.
- `IC` → `Form 60` and `DC` → `Disclaimer` labels started in codebase.

## 7. Previously Deferred / Pending Updates
See [pending-updates.md](file:///d:/Downloads/Antigravity%20Projects/Yash%20Honda%20Booking%20system/V3/docs/pending-updates.md):
- **Exchange Vehicle Trade-in Calculation** *(deferred until you ask to resume)*.
- **Move Document Storage from Supabase Storage → Cloudflare R2** *(long-term)*.
