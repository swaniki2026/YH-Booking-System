# V3 Pending / Future Updates

## 1. Exchange Vehicle Trade-in Calculation (Deferred — User will follow up)
- **Current behavior:** Selecting `Exchange` as the Booking Type only adds the required document slot (`Old Vehicle RC + Exchange Form` / `EXCH_RC_`). It does not adjust the booking balance automatically.
- **Planned update:** Add an Exchange Trade-in section (Old Vehicle Model, Registration No., Year/KMs/Owners, Offered Exchange Value) that automatically records the trade-in value as a `JV` (Journal Voucher) receipt/credit in the Receipts Ledger so it reduces the Pending Balance without altering the new vehicle's taxable Ex-Showroom / Invoice value.

## 2. Move Document Storage from Supabase Storage → Cloudflare R2 (Long-Term)
- **Goal:** Keep lightweight booking/master records (`~6 KB` per booking) in **Supabase Postgres**, and store all heavy PDF/JPG documents in **Cloudflare R2** (zero egress fees, unlimited scale).
- **Step 1 (Done):** `upsertV2Booking()` now automatically offloads any inline `dataUrl` to object storage and strips base64 copies before saving to Postgres `v2_bookings.payload`.
- **Step 2 (Pending):** Create an R2 bucket, add `R2_*` env vars to Vercel, and swap `uploadV2DocumentDataUrl()` + `getSignedDocUrlsBatch()` in `V3/webapp/src/lib/v2-db.ts` to use the R2 S3-compatible client (plus migrate existing files from `v2-documents` bucket).

