# UAT Checklist — Yash Honda Booking System (client process, 11 stages)

Run on https://yash-honda-booking-system.vercel.app. All demo logins use the 10-digit mobile number as both username and password.

## Demo users

| Mobile | Role |
|---|---|
| 9767724244 | Sales Executive |
| 9767724248 | Sales Manager / GM |
| 9876543210 | Accounts |
| 9767724249 | Invoice Dept |
| 9767724251 | Store Keeper |
| 9767724252 | RTO |
| 9767724250 | Billing |
| 9767724245 / 9000000001 / 9000000002 | Admin / CEO / Owner |

## End-to-end flow

1. **Sales (9767724244)** — New booking: search an existing mobile (quote retrieval if present), enter full customer identity, choose Cash or Finance (finance adds ₹500 HP charge), select model → colour (verify component prefill from model master), add optional accessories including one FOC item, upload Aadhaar + address proof (verify compression status text and 200/250 KB target), tick consent, review live preview, create. Verify Print/Email/WhatsApp are visible but disabled. Add a receipt reference with payment mode. Submit to Manager.
2. **Manager (9767724248)** — Approve to process, enter last 4 chassis digits. Verify booking moves to Accounts approval.
3. **Accounts (9876543210)** — Review receipt scans and uploaded documents inline, verify receipt, press OK for Invoice. Verify move to Invoice & Insurance.
4. **Invoice Dept (9767724249)** — Upload invoice, insurance, Form 21, accessories invoice (and RSA/warranty if applicable). Verify form 19/20 are noted as manual downloads. Press **both** OK for RTO and OK for PDI — verify the booking cannot advance with only one pressed.
5. **Store Keeper (9767724251)** — Verify expected vs issued items, enter technician name, mark accessories issued / PDI ready. Verify booking leaves the list and moves to RTO.
6. **RTO (9767724252)** — Enter passing number/date, upload RTO-done document, proceed to tax.
7. **Accounts (9876543210)** — Enter tax reference/date/optional amount, upload evidence, press Tax paid.
8. **Billing (9767724250)** — Upload tax receipt. Verify HSRP task is created only after this.
9. **RTO (9767724252)** — Place HSRP order with order number, then mark plate received with optional front/back photos and comments. Verify Ready for Delivery opens.
10. **Sales** — Mark Delivered with a delivery date. Verify final status.

## Cross-cutting checks

- **Date range** (Home, Bookings, Queue, Dashboard, Reports, Audit): Today / Week / MTD / YTD / Custom; confirm figures visibly reflect the chosen range.
- **Status colours**: completed = green, current = amber, pending = grey in the booking detail Workflow tab and 11-stage indicator.
- **Drill-down**: click KPI cards, stage counts and report rows; verify they open the relevant filtered list or booking.
- **Contact masking**: as Sales, customer mobile/email should be masked; as Admin/CEO/Owner, full values shown. Toggle per user/group in Admin → Contact privacy.
- **Compression**: Admin → Document rules shows 200/250 KB per type; verify oversized files show the exception note.
- **Notifications**: bell counter updates on stage handoff; drawer lists alerts; in-app only.
- **Reports**: Pending invoices grouped Model / Sales exec / FIN wise; RTO tax; HSRP.
- **Workflow tab**: pending steps must NOT be green.
- **Email / WhatsApp**: buttons present but disabled with "Available after initial release".

## Sign-off

Each department lead to mark Pass/Fail with notes. Pending client actions: approve consent clause v1, replace proposed master catalogue with final values, complete device/browser matrix.
