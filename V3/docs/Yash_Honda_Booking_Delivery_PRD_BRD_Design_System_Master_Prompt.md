# Yash Honda Booking & Delivery Management PWA
## BRD • PRD • Design System • Master Coding-Assistant Prompt

**Prepared for:** Yash Honda, Pune  
**Product and implementation partner:** Swaniki  
**Version:** 1.0  
**Status:** Baseline specification for implementation  
**Date:** 20 November 2026

---

# 0. Executive summary

Yash Honda requires an internal, mobile-first application to manage the operational journey of a two-wheeler booking from booking creation to **Ready for Delivery**. The system will coordinate Sales, Back Office, Accounts, Data Entry/EDP, PDI, and Management through department queues, controlled workflow transitions, document uploads, payment verification, and management reports.

The product is a **workflow and visibility layer**, not a replacement for existing receipt generation, accounting software, vehicle inventory, RTO systems, or HSRP vendor systems.

## Confirmed client decisions

1. An authorised user from **Sales, Back Office, or Management** can create a booking.
2. Receipts are already generated in a separate system. This PWA will not generate, edit, print, replace, or initially integrate with that receipt system. It records receipt references, payment amounts, and proof attachments so Accounts can verify cumulative payments.
3. **All booking payments must be completed and verified by Accounts before RTO processing is initiated.**
4. HSRP fitment is not tracked. The app tracks only HSRP request initiation and number-plate receipt, including proof photographs.
5. The final sequence is **PDI → HSRP → Ready for Delivery**.
6. Vehicle inventory, stock allocation, chassis number, and engine number tracking are outside the initial scope.
7. Customer delivery acknowledgement/signature and a detailed handover checklist are not required now. **Ready for Delivery** is the final status.
8. Workflow stages, groups, transitions, requirements, and conditions should be configurable.
9. The product is internal-only. No customer-facing portal is included.
10. Basic offline reading and draft capture are required. Approvals, payment verification, and sensitive transitions require an internet connection.
11. Documents should be compressed and kept below **250 KB** where possible/required by the process. The app should provide compression and clear size validation.

## Source terminology to preserve

The client’s process sheet lists financial fields **EX SR, INS AMT, STD, ACC AMT, HP, COATING, HELMETS, MISC, TOTAL DUE**. Do not expand EX SR, STD, or HP until the client supplies their exact meanings. The source also uses “FIN WISE” as a requested grouping for the pending-invoices report; its exact definition remains an open configuration item.

---

# Part I — Business Requirements Document (BRD)

## 1. Business overview and problem statement

The booking-to-delivery journey spans multiple departments and several document and payment checkpoints. Multiple receipts can exist against one booking. Accounts must verify the actual payments, ensure the full booking amount is paid before RTO is initiated, and separately process RTO tax payments. Teams need access to earlier documents and managers need reliable visibility into pending work.

The proposed application will provide one operational record for every booking, a traceable history of departmental hand-offs, a clear next action, and reports that expose bottlenecks.

## 2. Business objectives

| ID | Objective | Intended result |
|---|---|---|
| BO-01 | Centralise booking lifecycle tracking | One searchable booking record from creation to Ready for Delivery |
| BO-02 | Improve payment visibility | Clear total due, receipt total, verified total, and outstanding balance |
| BO-03 | Enforce payment-before-RTO | RTO cannot start until Accounts confirms full payment |
| BO-04 | Reduce manual follow-up | Department queues show actionable pending tasks |
| BO-05 | Improve document availability | Authorised teams can securely access required documents |
| BO-06 | Improve accountability | User, timestamp, remarks, and audit history for material actions |
| BO-07 | Improve management oversight | Pending-invoice, RTO-tax, and HSRP reports |
| BO-08 | Support mobile work | Installable responsive PWA |
| BO-09 | Reduce upload friction | Compression and file-size validation |
| BO-10 | Accommodate process changes | Admin-configurable workflow and permissions |

## 3. Stakeholders and departments

| Department / group | Core responsibility |
|---|---|
| Sales | Create bookings; enter booking/customer/vehicle/financial details; record existing receipt references and proofs; upload customer/RTO documents; submit booking for Accounts clearance |
| Back Office | Create bookings when authorised; maintain/confirm booking amount due as configured; perform RTO passing; upload Passing Over and tax receipt; initiate and track HSRP request and receipt |
| Accounts | Verify receipt references and payment proofs; maintain verified payment totals; approve invoicing; explicitly confirm full payment before RTO; record RTO tax payment and evidence |
| Data Entry / EDP | After Accounts clearance, upload sales invoice, insurance, Form 21, and accessories invoice |
| PDI | Issue accessories as per accessories invoice; perform PDI; mark PDI ready |
| Management | Create bookings when authorised; view dashboards/reports; perform permitted overrides |
| System Administrator | Manage users, groups, permissions, branches, catalogues, workflow configuration, and settings |

A user may belong to multiple groups. Permissions must be derived from group membership, explicit permissions, and applicable branch/location scope.

## 4. Scope

### 4.1 In scope — initial release

- Employee authentication and account administration.
- User groups, multi-group membership, and permission management.
- Branch/location and RedWing/BigWing classification where configured.
- Booking creation by authorised Sales, Back Office, and Management users.
- Customer and vehicle booking information.
- Financial components and calculated total due.
- Multiple receipt-reference records per booking, with proof uploads.
- Accounts verification of each receipt.
- Live totals for recorded, verified, and outstanding payments.
- Full-payment gate before RTO initiation.
- Accounts invoicing clearance.
- EDP uploads: sales invoice, insurance, Form 21, accessories invoice.
- Accessories selection/catalogue sufficient to prepare and check accessories invoice.
- RTO passing number and Passing Over document.
- Accounts RTO tax payment details and evidence.
- Back Office tax receipt upload.
- PDI accessory issuance and inspection readiness.
- HSRP request initiation and plate receipt confirmation with photographs.
- Final Ready for Delivery status.
- Configurable workflow stages, transitions, required documents, conditions, and assignment groups.
- Department task queues, reassignment, comments/remarks, and notifications.
- Management dashboard and the three specified operational reports.
- Search, filters, drill-down, export for authorised users, and audit trail.
- Mobile-first PWA and installability.
- Basic offline read access and draft capture.
- Image/PDF compression and file-size validation.

### 4.2 Out of scope — initial release

- Receipt creation, printing, editing, replacement, or direct integration.
- General ledger, accounting package, GST filing, or full finance system.
- Vehicle inventory, stock ledger, vehicle allocation/reservation, chassis number, or engine number tracking.
- HSRP fitment tracking.
- Customer-facing portal, customer accounts, or customer notifications.
- Customer delivery signature, acknowledgement, or handover checklist.
- Direct RTO, insurance-provider, or HSRP-vendor integration.
- Automated tax payment or payment gateway.
- Native Android/iOS app-store distribution.
- AI document extraction or AI decision-making.
- Attendance, payroll, HR, or service-centre workflows.

## 5. Target business process

### 5.1 End-to-end lifecycle

1. **Booking creation** — authorised Sales, Back Office, or Management user creates the booking.
2. **Booking amount** — financial components are entered and Total Due is calculated. The configured responsible team confirms the amount.
3. **Receipt references** — one or more receipts already generated elsewhere are recorded with amount, date/reference, and proof. The PWA does not generate the receipts.
4. **Customer/RTO documents** — address proofs and other required documents are uploaded.
5. **Accounts invoicing clearance** — booking is submitted to Accounts. Accounts checks receipt records and payment position, then approves or returns the booking.
6. **EDP processing** — after Accounts clearance, EDP uploads sales invoice, insurance PDF, Form 21, and accessories invoice.
7. **Full-payment gate** — before RTO is initiated, Accounts must verify that the total verified payments cover Total Due and explicitly confirm fully paid.
8. **RTO passing** — Back Office reviews relevant documents, records passing number, and uploads the Passing Over document.
9. **RTO tax payment** — Accounts reviews Passing Over, records tax-payment document number/date and uploads payment evidence/details.
10. **Tax receipt** — Back Office uploads tax receipt. The booking becomes eligible for PDI.
11. **PDI** — PDI issues accessories as per accessories invoice and records inspection completion/readiness.
12. **HSRP** — Back Office records HSRP request initiation. On receipt of the plate, marks it received and uploads photographs.
13. **Ready for Delivery** — when PDI is ready and HSRP is received, the booking reaches the final status.

### 5.2 Workflow overview

```mermaid
flowchart TD
    A[Booking created] --> B[Booking amount and documents]
    B --> C[Receipt references recorded]
    C --> D[Accounts invoicing clearance]
    D -->|Returned| B
    D -->|Approved| E[EDP invoice, insurance, Form 21, accessories invoice]
    E --> F{Full payment verified by Accounts?}
    F -->|No| G[Payment follow-up / receipt verification]
    G --> F
    F -->|Yes| H[Back Office RTO passing]
    H --> I[Passing Over uploaded]
    I --> J[Accounts RTO tax payment]
    J --> K[Back Office tax receipt upload]
    K --> L[PDI accessories and inspection]
    L --> M[PDI ready]
    M --> N[HSRP request initiated]
    N --> O[HSRP plate received + photos]
    O --> P[READY FOR DELIVERY]
```

The workflow engine must allow administrators to configure stages and transitions. The diagram above is the baseline process, not a hard-coded implementation instruction.

## 6. Financial and receipt requirements

### 6.1 Booking components

Store these as separate currency fields:

- EX SR
- INS AMT
- STD
- ACC AMT
- HP
- COATING
- HELMETS
- MISC
- TOTAL DUE (calculated)

Proposed initial formula, pending confirmation of component inclusion and abbreviations:

`Total Due = EX SR + INS AMT + STD + ACC AMT + HP + COATING + HELMETS + MISC`

Use decimal-safe currency storage (e.g. numeric with two decimal places), not floating-point. Support zero values. Keep a snapshot of component values when Accounts clears the financial amount. Changes after clearance require a privileged, reason-recorded reopen/amendment action and may require renewed clearance.

### 6.2 Receipt ledger

A booking can have many receipt records. Each receipt record should contain:

- Existing receipt number/reference.
- Receipt date.
- Amount.
- Payment mode (configurable list; optional until confirmed).
- Proof attachment(s).
- Entered by and entered timestamp.
- Verification status: Pending, Verified, Rejected, Clarification Required.
- Accounts verifier, verification timestamp, remarks.
- Rejection/clarification reason where applicable.

The application must clearly label this as a **receipt reference recorded in the workflow app**, not a receipt generated by it.

### 6.3 Payment calculations

- `Total Recorded = sum(amount for all non-deleted receipt records)`
- `Total Verified = sum(amount where verification_status = Verified)`
- `Outstanding = max(Total Due - Total Verified, 0)`
- `Excess = max(Total Verified - Total Due, 0)`
- `Payment Complete = Total Verified >= Total Due`

Only verified payments count toward the RTO gate. A proof upload or receipt entry alone is not payment verification. Rejected or clarification-required receipts do not count. The system should show pending verification amounts separately.

### 6.4 RTO gate

RTO initiation is blocked until:
- Total Due is present and not in an unresolved draft state.
- Total Verified is at least Total Due.
- Accounts has explicitly marked the booking fully paid.
- Required documents and EDP prerequisites are satisfied.
- No blocking receipt discrepancy remains.

Display a clear blocking reason and a breakdown of due/verified/outstanding amounts. Only authorised Accounts users can perform payment verification; only the configured Back Office role can initiate RTO.

## 7. Departmental hand-offs

| Stage | Responsible group | Required action | Output / next stage |
|---|---|---|---|
| Booking | Sales / Back Office / Management | Create and submit booking data | Booking record |
| Amount and proofs | Configured creator/Back Office | Confirm amount and upload customer/RTO papers | Booking ready for Accounts |
| Invoicing clearance | Accounts | Verify receipts and approve/return | Accounts clearance |
| Invoice preparation | Data Entry / EDP | Upload invoice, insurance, Form 21, accessories invoice | EDP complete |
| RTO passing | Back Office | Review documents, record passing number, upload Passing Over | Tax payment task |
| Tax payment | Accounts | Enter tax document number/date and evidence | Tax payment recorded |
| Tax receipt | Back Office | Upload tax receipt | PDI eligible |
| PDI | PDI | Issue accessories and complete inspection | PDI ready |
| HSRP | Back Office | Mark request initiated; mark plate received and upload photos | HSRP received |
| Final | System / authorised transition | Validate PDI ready + HSRP received | Ready for Delivery |

Accounts must have two clearly separated work queues:
- **Invoicing clearance / receipt verification**
- **RTO tax payment**

## 8. Business reports

### 8.1 Pending bookings for invoices

Required groupings:
- Model-wise.
- Sales-executive-wise.
- Finance-wise (“FIN WISE”; definition to be confirmed).

Show booking ID/date, customer, model/colour, sales executive, creator, Total Due, Total Verified, Outstanding, receipt verification state, Accounts clearance, EDP document state, current pending group, pending reason, and ageing.

Separate at least:
- Awaiting Accounts submission.
- Awaiting Accounts verification/clearance.
- Returned for correction.
- Accounts-cleared and awaiting EDP.
- EDP in progress / required files incomplete.

### 8.2 Pending RTO tax payments

Show:
- Passing Over uploaded but tax payment not recorded.
- Tax payment recorded but tax receipt not uploaded.
- Booking/customer/model/passing number.
- Passing Over upload date.
- Tax document number/date where available.
- Current pending group and ageing.

### 8.3 Pending HSRP orders

Show:
- PDI ready but HSRP request not initiated.
- HSRP request initiated but plate not received.
- Plate received but mandatory proof photographs are missing.
- Booking/customer/model, PDI-ready date, HSRP request date, received date, pending owner and ageing.

### 8.4 Common report behaviour

Filters: date range, branch/location, RedWing/BigWing, model, sales executive, creator, department, current stage, status, assigned user, and ageing. Support grouping, sorting, drill-down, report timestamp, and CSV/XLSX export for authorised users. All report results must respect user permissions and branch scope.

## 9. Business rules

| ID | Rule |
|---|---|
| BR-01 | Only active authenticated users may access the app. |
| BR-02 | Booking creation is permitted to authorised Sales, Back Office, and Management users. |
| BR-03 | One booking may have multiple receipt references. |
| BR-04 | The app does not generate or modify receipts. |
| BR-05 | Only Accounts-verified receipt amounts count toward Total Verified. |
| BR-06 | Full payment must be verified before RTO initiation. |
| BR-07 | EDP cannot proceed before Accounts invoicing clearance. |
| BR-08 | RTO requires EDP prerequisites, required papers, and payment gate satisfaction. |
| BR-09 | Accounts tax-payment queue is separate from invoicing clearance queue. |
| BR-10 | PDI requires tax receipt upload and prior required stages complete. |
| BR-11 | PDI accessory issuance is checked against the accessories invoice. |
| BR-12 | HSRP request and plate receipt are tracked; fitment is not. |
| BR-13 | Ready for Delivery is the final initial-release status. |
| BR-14 | Stock/chassis/engine allocation is out of scope. |
| BR-15 | Customer delivery acknowledgement is out of scope. |
| BR-16 | Material actions are attributed to a user and timestamp. |
| BR-17 | Documents are versioned; replacements do not erase history. |
| BR-18 | Privileged overrides capture reason, user, and timestamp. |
| BR-19 | Normal users cannot permanently delete bookings; cancellation retains history. |
| BR-20 | Offline drafts cannot approve, verify payments, clear stages, or perform sensitive actions. |

---

# Part II — Product Requirements Document (PRD)

## 10. Product vision and principles

**Vision:** A simple internal command centre that moves every booking through the right departments with clear ownership, verified payment controls, complete documents, and management visibility.

Principles:
1. One booking, one source of truth.
2. Action over status: queues explain what to do next.
3. Progressive disclosure: essential information first; detail in tabs/accordions.
4. No hidden financial assumptions.
5. Controlled hand-offs with visible blockers.
6. Mobile-first for daily work.
7. Auditability by default.
8. Configurable workflow without exposing workflow complexity to ordinary employees.
9. Safe offline behaviour.
10. Fast scanning of status, pending owner, blocker, and next action.

## 11. Personas and jobs to be done

### Sales / booking creator
- Create a booking without navigating a complex multi-page wizard.
- Record customer, model, colour, financial components, receipt references, and customer documents.
- See payment progress and respond to Accounts queries.
- Submit the booking for invoicing clearance.

### Back Office
- Review booking information and required documents.
- Complete RTO passing, upload Passing Over, upload tax receipt, and manage HSRP request/receipt.
- See exactly which prerequisite is blocking progress.

### Accounts
- Review all receipt references and proofs.
- Verify individual receipts and record remarks.
- See total due, verified amount, unverified amount, and outstanding balance.
- Approve/return invoicing clearance.
- Confirm fully paid before RTO.
- Process the separate RTO tax payment queue.

### EDP
- Work only on Accounts-cleared bookings.
- See a clear “OK to Invoice” indicator.
- Upload required invoice/insurance/Form 21/accessories documents.
- Replace incorrect documents while retaining versions.

### PDI
- See vehicles eligible for PDI.
- View accessories invoice.
- Record accessories issued and PDI result.
- Mark PDI ready or return for rectification.

### Management
- View pipeline health and ageing.
- Identify bottlenecks by department, branch, model, and employee.
- Drill down to individual bookings.
- Create bookings if authorised.

### Administrator
- Manage users, groups, permissions, branches, models, accessory catalogue, workflow stages, transitions, document requirements, and configuration.

## 12. Functional requirements

### 12.1 Authentication and user management

- Email/username-based sign-in with secure authentication.
- Password reset and account deactivation.
- Admin invitation/provisioning; no public self-registration by default.
- User profile includes name, employee code (if used), contact, active state, and assigned groups.
- A user may belong to multiple groups.
- Permission checks occur server-side and in database policies, not only in the UI.
- Session expiry and sign-out.
- Admin audit log for account/group/permission changes.

### 12.2 Booking creation

Booking creation is available to authorised Sales, Back Office, and Management users.

Recommended mobile form sections:
1. Booking identity and classification.
2. Customer details.
3. Vehicle/model and colour.
4. Financial components.
5. Receipt references.
6. Customer/RTO documents.
7. Review and save.

Fields:
- System-generated booking ID.
- Booking date/time.
- Branch/location.
- Business line: RedWing / BigWing (configurable).
- Customer name.
- Mobile number.
- Address.
- Model.
- Colour.
- Sales executive.
- Created by (system-derived).
- Passed by / approved by (capture when relevant; meaning and process to be confirmed).
- Financial component fields from the client source.
- Total Due (calculated).
- Internal notes.

Validation:
- Required fields configurable by stage.
- Mobile format validation for India, but do not assume a mobile number is unique across customers.
- Currency values must be non-negative unless a specifically authorised adjustment workflow is introduced.
- Prevent accidental duplicate submissions with idempotency.
- Show unsaved changes and save-draft state.
- Do not silently overwrite a previously approved financial snapshot.

### 12.3 Receipt references and payment tracker

- Add multiple receipt entries to a booking.
- Each receipt entry supports reference number, date, amount, optional mode, and proof upload.
- Receipt number duplicate detection should warn within the organisation; admin may configure whether duplicate references are blocked.
- Accounts queue displays pending receipt verification.
- Accounts can mark Verified, Rejected, or Clarification Required with remarks.
- Verified totals recalculate immediately after a successful server-side action.
- Show payment summary prominently:
  - Total Due
  - Total Recorded
  - Pending Verification
  - Total Verified
  - Outstanding
  - Excess, if any
- The RTO payment gate uses verified amounts only.

### 12.4 Accounts invoicing clearance

- Submit booking to Accounts.
- Accounts can inspect booking data, financial breakdown, receipt ledger, proofs, and customer/RTO papers.
- Actions: Approve for Invoicing, Return for Correction, Request Clarification.
- Approval captures approver, timestamp, and optional remarks.
- Return/clarification requires a reason.
- On approval, create EDP task and notify EDP.
- Financial snapshot becomes locked according to configuration.
- A privileged amendment must record reason and trigger re-clearance if configured.

### 12.5 EDP / Data Entry

EDP sees only bookings assigned/available to its permitted queue after Accounts clearance.

Required document slots:
- Sales Invoice PDF.
- Insurance PDF.
- Form 21 PDF.
- Accessories Invoice PDF.

Accessories:
- Select/type accessories from configurable catalogue.
- Store item description, quantity, and any relevant amount if required for invoice checking.
- Upload the accessories invoice PDF.
- PDI can view the final accessories invoice and the list of items to issue.

Completion action should validate required documents. Missing documents must be listed explicitly.

### 12.6 RTO passing — Back Office

- Accessible only after EDP requirements are complete and payment gate is satisfied.
- Display a visible green **Accounts Cleared / Fully Paid** state with supporting totals.
- Back Office can view/download sales invoice, insurance, Form 21, customer proofs, and other configured RTO documents.
- Record RTO passing number.
- Record passing date if required by configuration.
- Upload Passing Over document.
- On successful completion, create Accounts tax-payment task and notify Accounts.

### 12.7 RTO tax payment — Accounts

Separate from the invoicing clearance queue.

- View Passing Over document and booking context.
- Enter tax payment document/reference number.
- Enter payment date.
- Upload payment details/evidence.
- Record Accounts user and timestamp.
- Submit/mark tax payment recorded.
- Create Back Office task for tax receipt upload.

### 12.8 Tax receipt — Back Office

- View tax-payment details/evidence.
- Upload tax receipt PDF/image.
- Retain previous versions.
- Mark tax receipt uploaded.
- On successful completion, activate PDI eligibility.

### 12.9 PDI

- PDI queue shows bookings eligible after tax receipt.
- PDI user can view accessories invoice and selected accessories.
- Record accessories issued; support item-level issued/not-issued and remarks if client wants the checklist. At minimum, record that accessories were issued as per invoice.
- Record inspection result: In Progress, Ready, Failed/Rectification Required.
- If failed, capture remarks and create a rectification/reinspection task; do not progress to HSRP until PDI is Ready.
- Mark PDI Ready with user and timestamp.

### 12.10 HSRP

- Back Office queue should show PDI-ready bookings awaiting HSRP action.
- Action: HSRP Request Initiated.
- Capture request date and optional request/reference number.
- Action: HSRP Plate Received.
- Capture received date and upload proof photographs.
- No fitment status or fitment evidence in this release.
- Plate receipt should require configured proof images before completion.

### 12.11 Ready for Delivery

- Final status is reached only after:
  - PDI is Ready.
  - HSRP request is Initiated.
  - HSRP plate is Received.
  - Required HSRP proof photographs are uploaded (if configured as mandatory).
  - All configured final-stage requirements are met.
- Display **READY FOR DELIVERY** as the final status.
- Do not add customer signature or delivery handover form in this release.
- Management can view ready-for-delivery bookings separately.

### 12.12 Workflow configuration

Admin-configurable items:
- Workflow template and version.
- Stages and display order.
- Stage owner group(s).
- Allowed transitions.
- Transition action label.
- Required fields and documents per transition.
- Conditional gates (e.g. Accounts clearance, full payment, tax receipt, PDI Ready).
- Assignment mode: group queue, named user, or manual assignment.
- SLA target and escalation rule.
- Whether a stage can be returned/reopened.
- Notifications triggered by transitions.

Requirements:
- Workflow changes must be versioned.
- Existing bookings remain on the workflow version with which they started unless an authorised migration is run.
- A transition must be validated on the server against the active workflow version and current record state.
- Never rely on front-end-only conditions to enforce business gates.

### 12.13 Task queues

Each queue item should show:
- Booking ID.
- Customer and model.
- Current stage.
- Required next action.
- Pending age / SLA state.
- Assigned group/user.
- Blocking reason, if any.
- Priority if configured.

Queue functions:
- Search and filter.
- Sort by age, booking date, model, branch, and assigned user.
- Claim/assign/reassign task if permitted.
- Open booking.
- Add internal remark.
- Mark blocked with reason.
- View task history.

### 12.14 Dashboard

Employee home:
- My pending tasks.
- My group queues.
- Recently updated bookings.
- Items returned to me.
- Offline draft/sync indicator.

Management dashboard:
- Active bookings.
- New bookings today.
- Ready for Delivery this month.
- Awaiting delivery.
- Overdue bookings.
- Average booking-to-ready duration (define start/end dates consistently).
- Stage pipeline counts.
- Pending/overdue by department.
- Exceptions: unpaid bookings approaching RTO, long-pending receipt verification, missing EDP files, pending tax receipt, PDI failures, HSRP delays.

Filters:
- Date range.
- Branch/location.
- RedWing/BigWing.
- Model.
- Department/stage.
- Employee/sales executive.
- Pending/overdue/completed.
- Booking date and pending-age range.

### 12.15 Search

Global search should support:
- Booking ID.
- Customer name.
- Customer mobile.
- Receipt reference.
- Model.
- Invoice number (if captured).
- RTO passing number.
- Tax document/reference number.
- HSRP request/reference number.

Search results must respect permissions. Avoid exposing customer details to unauthorised users.

### 12.16 Notifications

In-app notifications for:
- New task assigned.
- Booking submitted to Accounts.
- Booking returned or clarification requested.
- Accounts clearance approved.
- EDP documents completed.
- RTO task created.
- Tax payment task created.
- Tax receipt pending/uploaded.
- PDI eligible/failed/ready.
- HSRP request pending/plate received.
- Booking marked Ready for Delivery.
- SLA escalation.

Web push can be enabled as an optional enhancement after the core in-app notification system. Notifications must not include sensitive customer documents or full personal data.

### 12.17 Offline and sync

- Cache app shell and permitted reference data.
- Allow users to view previously loaded, permitted booking summaries when offline, subject to secure device-storage strategy.
- Allow draft booking capture and draft notes/uploads where feasible.
- Show explicit Offline / Pending Sync / Synced / Sync Failed states.
- Queue draft operations with unique client-generated IDs and idempotent sync.
- Resolve conflicts visibly; do not silently overwrite server data.
- Do not permit offline payment verification, Accounts clearance, tax-payment confirmation, PDI-ready, HSRP-received, or Ready for Delivery transitions.
- Provide a manual retry for failed sync.
- Sensitive data should not be persisted in long-lived browser storage unless justified and protected.

### 12.18 Document handling

Document categories:
- Customer address proof 1/2/3 and other RTO papers.
- Receipt proof.
- Sales invoice.
- Insurance.
- Form 21.
- Accessories invoice.
- Passing Over.
- RTO tax payment evidence.
- Tax receipt.
- HSRP proof photographs.
- Other configurable document types.

Requirements:
- Private object storage; no permanent public URLs.
- Upload using short-lived signed URLs or authenticated storage access.
- File metadata in database; binary in object storage.
- Versioning, uploader, upload time, file type, size, checksum, category, and related booking/task.
- Client-side compression before upload, with server-side validation.
- Target under 250 KB for applicable files. If a PDF cannot be reduced while remaining legible, show an explicit exception path for an authorised user rather than silently degrading it.
- Preserve originals only if the client explicitly approves the storage/cost implications; recommended default is to retain the uploaded source plus compressed working copy only when policy and storage budget permit.
- Validate MIME type and file signature; do not trust extension alone.
- Malware scanning before making files available to other users is recommended.
- Signed URL expiry and permission checks.
- Log document view/download where appropriate.
- Never expose document storage keys or unrestricted bucket URLs in client code.

### 12.19 Audit and history

Audit events should include:
- Booking created/edited/cancelled.
- Financial component changes and recalculations.
- Receipt added/edited/verified/rejected/clarification requested.
- Payment-complete confirmation.
- Stage transition and return.
- Task assignment/reassignment.
- Document uploaded/replaced/viewed/downloaded where required.
- Tax payment details entered.
- PDI status changes.
- HSRP request/receipt changes.
- Permission/group/workflow changes.
- Manager override/reopen.

Each event: actor, action, entity, timestamp, before/after values for material fields, reason/remarks, source (online/offline sync), and correlation/request ID.

## 13. Information architecture and navigation

### 13.1 Primary navigation

Mobile bottom navigation (recommended):
1. **Home** — personal task summary and dashboard.
2. **Bookings** — search and booking records.
3. **My Queue** — group/user tasks.
4. **Reports** — authorised management reports.
5. **More** — profile, notifications, admin tools, settings.

Desktop navigation can use a compact left sidebar with the same destinations.

### 13.2 Booking detail structure

Header:
- Booking ID.
- Customer name and mobile.
- Model / colour.
- Branch and RedWing/BigWing.
- Current stage/status.
- Pending group/user.
- Next action.

Tabs or sections:
1. Overview.
2. Payments.
3. Documents.
4. Workflow / Tasks.
5. Activity / Audit.

Overview cards:
- Booking summary.
- Payment summary.
- Workflow progress.
- Current task / blocker.
- Key dates.

Use accordions for long document lists and historical stages. Keep primary permitted action visible near the bottom on mobile.

## 14. Suggested screen inventory

| Screen | Purpose |
|---|---|
| Sign in | Employee authentication |
| Home | My tasks, group summary, recent bookings |
| Booking list | Search/filter/sort bookings |
| New booking | Multi-section booking creation |
| Booking detail | Overview and current state |
| Payment ledger | Receipt references, verification, totals |
| Accounts invoicing queue | Review and clear/return bookings |
| EDP queue | Upload invoice and supporting documents |
| RTO queue | Passing number and Passing Over |
| Accounts tax queue | Tax payment details and evidence |
| Tax receipt queue | Upload tax receipt |
| PDI queue/detail | Accessories and inspection readiness |
| HSRP queue/detail | Request initiated and plate received |
| Ready for Delivery list | Final-stage bookings |
| Management dashboard | KPIs and stage pipeline |
| Pending invoices report | Model/sales/finance grouping |
| Pending RTO tax report | Tax payment/receipt ageing |
| Pending HSRP report | HSRP order/receipt ageing |
| Notifications | Task and status alerts |
| User/group admin | Users and multi-group membership |
| Permission admin | Group permissions and scopes |
| Workflow builder | Stages, transitions, conditions, requirements |
| Catalogue admin | Vehicle models and accessories |
| Audit log | Searchable event history |
| Settings | Branches, labels, upload rules, SLA, notification preferences |

## 15. Acceptance criteria

### Booking
- An authorised Sales, Back Office, or Management user can create a booking.
- Booking ID is unique and generated by the system.
- Financial components calculate Total Due according to configured formula.
- Multiple receipt references can be added.
- Customer/RTO documents can be uploaded and viewed by authorised users.

### Payment
- Receipt entry does not count as verified payment.
- Accounts can verify, reject, or request clarification on a receipt.
- Totals update correctly and display due, recorded, pending verification, verified, outstanding, and excess.
- RTO initiation is blocked if verified payments are below Total Due.
- RTO initiation is blocked until Accounts explicitly confirms fully paid.

### Department workflow
- EDP cannot access the actionable invoice task before Accounts clearance.
- EDP can upload all required documents and the system validates completeness.
- Back Office cannot initiate RTO until EDP prerequisites and payment gate are met.
- Passing Over upload creates an Accounts tax-payment task.
- Tax payment completion creates a Back Office tax receipt task.
- Tax receipt upload enables PDI.
- PDI Ready and HSRP Plate Received are both required before Ready for Delivery.
- HSRP fitment is not represented as a required status.

### Reports
- All three required reports return correct records and ageing.
- Users can filter and drill down.
- Reports respect access scope.

### Security and audit
- Unauthorised users cannot view or mutate restricted bookings/documents.
- Direct API calls cannot bypass workflow gates.
- Material changes create audit records.
- Document links are private and time-limited.

### PWA and documents
- App is installable on supported mobile browsers.
- Main layouts work on phone, tablet, and desktop.
- Offline drafts show sync state and do not perform sensitive transitions.
- Applicable uploads are compressed/validated against the 250 KB limit or routed through an explicit exception flow.

---

# Part III — Data model and technical architecture

## 16. Recommended implementation architecture

Recommended baseline stack, subject to Swaniki/client deployment decisions:

- **Frontend:** Next.js + TypeScript.
- **UI:** Tailwind CSS + shadcn/ui, with a project-specific design token layer.
- **PWA:** Web App Manifest + service worker; Workbox or equivalent if needed.
- **Backend/data:** Supabase PostgreSQL, Auth, and server-side functions/RPC where appropriate.
- **Storage:** Private Supabase Storage or Cloudflare R2 with authenticated upload/download flow.
- **Hosting:** Vercel for the Next.js application.
- **Validation:** Zod or equivalent shared schemas.
- **Forms:** React Hook Form or equivalent.
- **Tables:** TanStack Table or equivalent.
- **Charts:** Recharts or equivalent.
- **Monitoring:** Error tracking and structured server logs.
- **Testing:** Vitest/Jest, React Testing Library, Playwright, and database/RLS tests.

Keep business rules in server-side services/database transactions. The browser must never be the authority for payment gates or stage transitions.

## 17. Core data entities

A relational model is recommended. Names below are logical names; the coding assistant may refine naming while preserving semantics.

### Identity and access
- `profiles`
- `groups`
- `user_groups`
- `permissions`
- `group_permissions`
- `user_permission_overrides` (optional)
- `branches`

### Master data
- `business_lines` (RedWing, BigWing)
- `vehicle_models`
- `vehicle_colours`
- `accessory_catalogue`
- `payment_modes` (configurable)
- `document_types`

### Booking and finance
- `customers`
- `bookings`
- `booking_price_components`
- `booking_financial_snapshots`
- `booking_receipts`
- `receipt_verifications`

### Workflow and work management
- `workflow_templates`
- `workflow_versions`
- `workflow_stages`
- `workflow_transitions`
- `workflow_transition_conditions`
- `booking_workflows`
- `tasks`
- `task_assignments`
- `task_comments`
- `sla_rules`
- `workflow_events`

### Stage-specific records
- `invoice_records`
- `invoice_accessories`
- `rto_records`
- `tax_payments`
- `pdi_records`
- `pdi_accessory_issues`
- `hsrp_records`
- `delivery_readiness_records` (optional summary; no customer handover data)

### Documents, notifications, and governance
- `documents`
- `document_versions`
- `notifications`
- `audit_logs`
- `system_settings`

## 18. Suggested key fields

### `bookings`
- `id` UUID primary key.
- `booking_number` unique human-readable identifier.
- `booking_date`.
- `branch_id`.
- `business_line_id`.
- `customer_id`.
- `vehicle_model_id`.
- `vehicle_colour_id` or configured text value.
- `sales_executive_user_id`.
- `created_by_user_id`.
- `passed_by_user_id` nullable.
- `current_workflow_id`.
- `current_stage_id`.
- `status`.
- `total_due` numeric(12,2).
- `total_recorded` derived/cached.
- `total_verified` derived/cached.
- `outstanding_amount` derived/cached.
- `payment_complete` derived/cached, never trusted without server recomputation.
- `cancelled_at`, `cancelled_by`, `cancellation_reason`.
- `created_at`, `updated_at`.

### `booking_price_components`
- `id`, `booking_id`.
- `component_code` (EX_SR, INS_AMT, STD, ACC_AMT, HP, COATING, HELMETS, MISC).
- `amount` numeric(12,2).
- `included_in_total` boolean.
- `created_at`, `updated_at`.

### `booking_receipts`
- `id`, `booking_id`.
- `receipt_reference`.
- `receipt_date`.
- `amount` numeric(12,2).
- `payment_mode_id` nullable.
- `status` (PENDING, VERIFIED, REJECTED, CLARIFICATION_REQUIRED).
- `entered_by`, `entered_at`.
- `updated_at`.

### `receipt_verifications`
- `id`, `booking_receipt_id`.
- `decision` (VERIFIED, REJECTED, CLARIFICATION_REQUIRED).
- `remarks`, `reason`.
- `verified_by`, `verified_at`.

Keep verification history append-only; do not overwrite the prior decision history.

### `documents`
- `id`, `booking_id`, `document_type_id`.
- `stage_id` nullable.
- `current_version_id` nullable.
- `uploaded_by`, `created_at`.

### `document_versions`
- `id`, `document_id`.
- `storage_key`.
- `original_filename`.
- `mime_type`.
- `size_bytes`.
- `checksum`.
- `version_number`.
- `uploaded_by`, `uploaded_at`.
- `compression_status`.
- `scan_status` (if malware scanning is implemented).
- `metadata` JSONB for non-sensitive technical metadata.

### `workflow_templates` / `workflow_versions`
- Template name and active flag.
- Version number, published timestamp, published by.
- Existing bookings remain pinned to their workflow version unless migrated.

### `workflow_stages`
- Workflow version, stage key, label, sequence, owning group(s), SLA, stage type, active flag.

### `workflow_transitions`
- From stage, to stage, action key, action label, permission key, required fields/documents, condition configuration, reason-required flag.

### `tasks`
- Booking, workflow stage, task type, status, assigned group, assigned user, created/due/completed timestamps, blocked reason, priority.

### Stage-specific entities
- `invoice_records`: invoice number/date if captured, document references, version/history.
- `invoice_accessories`: catalogue item or description, quantity, amount if required.
- `rto_records`: passing number/date, Passing Over document.
- `tax_payments`: tax document/reference number, payment date, amount if applicable, evidence documents, recorded by/time.
- `pdi_records`: status, inspection remarks, ready by/time.
- `pdi_accessory_issues`: accessory item, quantity expected/issued, remarks.
- `hsrp_records`: request initiated flag/date/reference; plate received flag/date; proof document references.

## 19. Data integrity and workflow transaction rules

- Use database transactions for transitions that update stage, create next task, write workflow event, and create notification.
- Recompute financial totals server-side from receipt and component rows.
- Prevent concurrent duplicate transitions with optimistic concurrency/version checks.
- Use unique constraints for booking number and appropriate external references.
- Store money as decimal/numeric.
- Use UTC timestamps in storage and display in Asia/Kolkata.
- Use soft cancellation/archive, not hard delete, for business records.
- Keep workflow definition version attached to each active booking.
- Do not allow client-supplied role names or stage IDs to bypass permission checks.

## 20. Security, privacy, and access control

### Authentication
- Use managed authentication with secure session handling.
- Disable public sign-up unless explicitly required.
- Provision users through an administrator workflow.
- Support immediate deactivation/revocation.

### Authorisation
- Role/group permissions must be checked server-side.
- Multi-group membership supported.
- Scope records by branch/business line where configured.
- Management-wide access must be explicitly granted.
- Apply least privilege to customer data and document access.
- Protect all storage buckets as private.
- Generate short-lived signed links only after authorisation.
- Never place service-role keys in the browser.

### Suggested permission keys

- `booking.create`
- `booking.view`
- `booking.view_all`
- `booking.edit_draft`
- `booking.edit_financials`
- `booking.submit_accounts`
- `booking.cancel`
- `booking.reopen`
- `receipt.add`
- `receipt.view`
- `receipt.verify`
- `accounts.invoice_clear`
- `edp.process`
- `document.upload`
- `document.view`
- `document.download`
- `rto.process`
- `accounts.tax_payment`
- `backoffice.tax_receipt`
- `pdi.process`
- `hsrp.update`
- `booking.mark_ready_for_delivery`
- `reports.view`
- `reports.export`
- `users.manage`
- `groups.manage`
- `permissions.manage`
- `workflow.manage`
- `audit.view`
- `settings.manage`

### Data protection
- Collect only information needed for booking processing.
- Define retention and deletion rules with Yash Honda.
- Mask sensitive identifiers if any are later collected.
- Log privileged access and administrative changes.
- Do not put customer documents or full personal details in push notification payloads.
- Provide privacy notice/terms and internal acceptable-use text approved by the client/legal advisor before production.

## 21. Document compression and storage strategy

- Support PDF, JPEG, PNG, and any additional client-approved formats.
- Compress images in browser using a tested library and adjustable quality/dimensions.
- For PDFs, use a safe PDF optimisation path; do not rasterise every page by default if that makes text unreadable.
- Enforce the 250 KB target/limit according to document type configuration.
- If compression cannot achieve the limit without unacceptable loss of legibility, stop and show the user the reason. Allow only a configured authorised exception with an audit reason if client policy permits.
- Validate final file size and MIME/signature server-side.
- Store files in private object storage; store metadata and references in PostgreSQL.
- Use signed upload/download URLs with short expiry.
- Maintain document versions and checksum.
- Consider malware scanning before files become visible to other departments.
- Define maximum page count and maximum source upload size in admin settings.

## 22. Offline/PWA technical behaviour

- Cache static app shell and versioned assets.
- Use a secure, minimal offline cache for permitted reference data.
- Use IndexedDB for draft queue only where necessary; avoid storing sensitive documents or unnecessary personal data.
- Generate client-side operation IDs for idempotent draft sync.
- On reconnect, sync drafts and display per-item success/failure.
- Detect server-side edits and present a conflict-resolution screen.
- Sensitive transitions always call online server endpoints and fail closed when offline.
- Provide install prompt guidance where browser/platform permits.
- Include manifest icons, theme colour, standalone display mode, service-worker update handling, and offline fallback screen.

## 23. Non-functional requirements

| Area | Requirement |
|---|---|
| Responsive design | Optimised for 360px+ mobile widths; tablet and desktop supported |
| Performance | Fast initial load; paginate large queues; lazy-load document previews |
| Availability | Production-grade hosted service with monitored errors |
| Security | Server-side authorisation, private storage, secure sessions, RLS or equivalent |
| Audit | Material business actions are immutable/auditable |
| Reliability | Idempotent transitions and safe retry |
| Accessibility | WCAG 2.1 AA-oriented contrast, focus, labels, and keyboard support |
| Time zone | Display Asia/Kolkata; store UTC |
| Currency | INR, Indian number formatting |
| Browser support | Current Chrome/Edge/Safari mobile and desktop versions |
| Scalability | Support multiple branches and growing booking volume |
| Maintainability | Typed domain models, modular services, tests, documented migrations |

## 24. Deployment and environments

Recommended:
- Development, staging, and production environments.
- Separate Supabase projects or isolated environments for staging and production.
- Vercel deployment with environment-specific variables.
- Database migrations committed to source control.
- Automated lint, type-check, unit tests, and build on pull request.
- Staging acceptance testing with representative users from each department.
- Production backups and documented restore procedure.
- Error monitoring and audit review.
- Seed scripts for initial groups, permissions, workflow, branches, vehicle models, and accessory catalogue.

---

# Part IV — Design System

## 25. Design direction

Create a clean, premium, operational interface appropriate for a Honda dealership. It should feel trustworthy, precise, and fast rather than like a generic ERP. Use Honda-inspired red as a restrained accent, not as a full-screen background. The interface should be light-first, with strong typography, calm neutral surfaces, clear status colours, and high-contrast primary actions.

The app is mobile-first, but desktop management dashboards should make good use of available width. Avoid clutter, excessive gradients, decorative illustrations, and dense tables on mobile.

**Brand asset rule:** Use official Yash Honda/Honda logos and approved assets supplied by the client. Do not recreate or approximate a trademark logo. If no approved asset is available, use a text wordmark placeholder until supplied.

## 26. Colour tokens

Suggested starting palette; validate against approved Yash Honda brand assets before production.

| Token | Hex | Usage |
|---|---|---|
| `brand.primary` | `#CC0000` | Primary CTA, key brand accent |
| `brand.primaryHover` | `#A80000` | Hover/pressed |
| `brand.primarySoft` | `#FCEBEC` | Subtle highlighted surface |
| `neutral.950` | `#17191C` | Primary text |
| `neutral.700` | `#4B5563` | Secondary text |
| `neutral.500` | `#737B86` | Muted text |
| `neutral.300` | `#D9DEE5` | Borders |
| `neutral.200` | `#E9EDF2` | Dividers |
| `neutral.100` | `#F4F6F8` | App background |
| `surface` | `#FFFFFF` | Cards and panels |
| `success` | `#16834A` | Approved, complete, ready |
| `successSoft` | `#EAF7EF` | Success background |
| `warning` | `#B66A00` | Pending, attention |
| `warningSoft` | `#FFF4DF` | Warning background |
| `danger` | `#C62828` | Rejected, blocked, overdue |
| `dangerSoft` | `#FDECEC` | Error background |
| `info` | `#2563A6` | Informational state |
| `infoSoft` | `#EAF2FC` | Information background |

Use colour with text and/or icons; never communicate status by colour alone. Maintain WCAG AA contrast for text and controls.

## 27. Typography

Recommended:
- Primary font: **Inter** or a similarly legible modern sans-serif.
- Numeric/financial values: tabular numerals.
- Headings: semibold; body: regular.
- Avoid ultra-light weights and all-caps paragraphs.

| Style | Size / line height | Weight | Usage |
|---|---|---|---|
| Display | 28 / 34 px | 700 | Dashboard headline, sparingly |
| H1 | 24 / 30 px | 650–700 | Page title |
| H2 | 20 / 26 px | 600 | Section heading |
| H3 | 16 / 22 px | 600 | Card/section title |
| Body | 14 / 21 px | 400 | Main content |
| Body small | 13 / 19 px | 400 | Supporting text |
| Label | 12 / 16 px | 600 | Form labels, metadata |
| Caption | 11 / 15 px | 400 | Timestamps, helper text |
| KPI | 26–32 px | 650–700 | Dashboard metrics |

## 28. Spacing, sizing, and shape

Use a 4 px base spacing scale:
- 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px.

Recommended:
- Mobile page gutter: 16 px.
- Tablet gutter: 24 px.
- Desktop content max width: 1440 px.
- Card padding: 16–20 px.
- Form field height: 44–48 px.
- Primary button height: 48 px on mobile; 40–44 px desktop.
- Input radius: 10 px.
- Card radius: 14 px.
- Modal radius: 16 px.
- Pills: fully rounded.
- Border: 1 px neutral border.
- Shadows: subtle and rare; use borders for most separation.

## 29. Layout system

### Mobile
- Top app bar with page title and notifications/profile.
- Bottom navigation with five destinations.
- One-column cards.
- Sticky bottom action area for the primary task action where appropriate.
- Tables become stacked list rows/cards.
- Filters open in a bottom sheet.
- Use accordions for long document and activity sections.

### Tablet
- Compact sidebar or top navigation.
- Two-column summary cards.
- Tables where there is sufficient width.

### Desktop
- Left navigation sidebar.
- Top bar with global search, branch context, notifications, and profile.
- Main content max width around 1440 px.
- Dashboard KPI row and pipeline/report panels.
- Persistent filter bar on reports.

## 30. Component specifications

### Buttons
- Primary: brand red, white text; one primary action per screen/section.
- Secondary: white/neutral surface with border.
- Tertiary: text button.
- Destructive: danger styling, confirmation required.
- Disabled: clear disabled state with explanation when blocked.
- Loading: preserve button width and show progress indicator.

Action labels should be explicit: “Approve for Invoicing”, “Return for Correction”, “Mark Fully Paid”, “Upload Tax Receipt”, “Mark PDI Ready”, “HSRP Request Initiated”, “Mark Plate Received”, “Mark Ready for Delivery”.

### Status badges

Use concise text labels:
- Draft
- Awaiting Accounts
- Returned
- Accounts Cleared
- Awaiting EDP
- EDP In Progress
- Awaiting Full Payment
- Fully Paid
- Awaiting RTO
- RTO In Progress
- Awaiting Tax Payment
- Awaiting Tax Receipt
- PDI Pending
- PDI In Progress
- PDI Ready
- HSRP Pending
- HSRP Requested
- HSRP Received
- Ready for Delivery
- Cancelled
- Blocked

Badge colour should map to semantic status; do not rely on colour alone.

### Cards
- White surface, subtle border, 14 px radius.
- Heading and context at top.
- Primary number/status visually clear.
- Supporting metadata muted.
- Avoid multiple competing accent colours in one card.

### Forms
- Labels above fields.
- Required marker and helper text.
- Inline validation near field.
- Numeric currency fields right-aligned with INR formatting.
- Group long forms into named sections.
- Use save draft and explicit submit actions.
- On mobile, avoid two-column forms except for short paired fields.

### Tables and lists
- Desktop tables with sticky header and compact row height.
- Mobile cards with key fields and status; secondary details in expansion.
- Always show pending age and next action in queues.
- Keep row actions limited; open detail for full actions.

### Document upload
- Large touch target with “Take photo”, “Choose file”, or “Browse”.
- Show file name, type, size, compression result, upload progress, and status.
- Preview images/PDFs securely.
- Provide replace action while preserving history.
- Explain when a file exceeds 250 KB and what the user can do.

### Dialogs and bottom sheets
- Confirm irreversible or privileged actions.
- Require a reason for return, cancellation, override, or reopen.
- Use bottom sheets for mobile filters and lightweight selection.
- Avoid modal-on-modal patterns.

### Empty, loading, and error states
- Empty state explains why there is no work and the next useful action.
- Skeletons for list/card loading.
- Retry action for transient errors.
- Never show a blank screen when offline; show offline state and cached-data timestamp.

## 31. Status and workflow visual language

- Green: verified/approved/complete/ready.
- Amber: pending/awaiting/attention.
- Red: rejected/blocked/overdue/error.
- Blue: informational/in progress where appropriate.
- Grey: draft/inactive/not started.

Every status must have a plain-language label and, where useful, a short explanation. A green “Accounts Cleared” indicator in EDP and Back Office views should be prominent, with a tap/click to see the approver and clearance timestamp.

## 32. UX details by key screen

### Home
- Greeting and current branch context.
- Compact “My Tasks” number.
- Priority list of tasks sorted by overdue/age.
- Department queue summary.
- Recent bookings.
- Offline/sync status indicator.

### Booking list
- Search at top.
- Filter chips for status, branch, business line, and date.
- Sort by newest, oldest pending, or recently updated.
- Each mobile row shows booking ID, customer, model, current stage, pending age, and next action.

### Booking detail
- Strong header with booking number and current status.
- Payment summary strip.
- Workflow stepper with completed/current/upcoming stages.
- “Next action” panel.
- Tabs/accordions for details, payments, documents, workflow, activity.
- Sticky primary action for permitted users.

### Accounts review
- Payment summary at top.
- Receipt ledger with each proof preview.
- Clear verification action per receipt.
- Overall clearance action separated from receipt verification.
- Return/clarification requires a reason.
- Full-payment confirmation is a distinct action and cannot be inferred from invoicing clearance.

### EDP
- Green Accounts clearance banner.
- Four document upload cards.
- Accessories selector and invoice upload.
- Completion checklist.

### Back Office RTO
- Payment-complete banner with due/verified/outstanding.
- Document checklist.
- Passing number field.
- Passing Over upload.
- Clear “Send to Accounts for Tax Payment” action.

### PDI
- Accessories invoice preview.
- Accessories issuance confirmation.
- Inspection result and remarks.
- “Mark PDI Ready” action.

### HSRP
- Two-step compact tracker: Request Initiated → Plate Received.
- Request date/reference.
- Plate receipt date and required photos.
- No fitment controls.

### Ready for Delivery
- Final status banner.
- Summary of completed PDI and HSRP.
- No customer acknowledgement form in this release.

### Management dashboard
- KPI cards.
- Department pipeline.
- Three report shortcuts.
- Ageing and exception panels.
- Filters in a compact toolbar.
- Click-through to filtered booking list.

## 33. Design acceptance checklist

- Interface is light-first and usable in bright showroom/office conditions.
- Primary actions are easy to reach on a phone.
- Every task shows owner, age, blocker, and next action.
- Financial figures are visually distinct and consistently formatted.
- Verified and unverified payments are never visually conflated.
- Status badges include text.
- Forms have clear validation and save-draft behaviour.
- Uploads show compression and size feedback.
- No screen is overloaded with all workflow details at once.
- Desktop tables and mobile cards use the same underlying data.
- Accessibility: keyboard navigation, focus indicators, semantic labels, contrast, and touch target sizing.

---

# Part V — Delivery plan and open decisions

## 34. Suggested implementation phases

### Phase 0 — Discovery and configuration
- Confirm branch/location list and RedWing/BigWing structure.
- Confirm exact meanings of EX SR, STD, HP, and “FIN WISE”.
- Confirm which role enters/validates each price component and who locks Total Due.
- Confirm required customer/RTO document checklist.
- Confirm whether receipt payment mode and receipt number uniqueness are mandatory.
- Confirm whether Accounts clearance and full-payment confirmation are separate actions (recommended: yes).
- Confirm Passing Over document meaning and required metadata.
- Confirm PDI accessory checklist detail.
- Confirm whether HSRP proof photos are mandatory and number/type.
- Confirm SLAs and escalation recipients.
- Obtain approved logo/brand assets and initial user/group/branch/model lists.

### Phase 1 — Foundation
- Authentication, profiles, groups, permissions, branches.
- Booking creation and edit.
- Financial components and receipt ledger.
- Private document upload, compression, versioning.
- Audit trail.

### Phase 2 — Core workflow
- Configurable workflow engine.
- Accounts invoicing clearance.
- EDP stage.
- Payment-complete RTO gate.
- Back Office RTO and Passing Over.
- Accounts tax payment.
- Back Office tax receipt.

### Phase 3 — PDI, HSRP, and final status
- PDI queue and accessory issuance.
- PDI readiness and rectification path.
- HSRP request and plate receipt.
- Ready for Delivery.

### Phase 4 — Dashboards and reports
- Employee home and queues.
- Management dashboard.
- Three required reports.
- Filters, drill-down, export, notifications.

### Phase 5 — PWA hardening and rollout
- Offline draft/sync.
- PWA installation and update handling.
- Security/RLS testing.
- Performance, accessibility, and device testing.
- UAT with all departments.
- Production deployment and training.

## 35. Open decisions to resolve before production

These are not blockers to building a configurable foundation, but must be confirmed before finalising business rules:

1. Exact meanings and inclusion rules for EX SR, STD, and HP.
2. “FIN WISE” report grouping definition.
3. Who enters financial components and who verifies/locks Total Due. Client has confirmed booking creators can be Sales, Back Office, or Management, but not the exact financial-field ownership.
4. Whether Accounts invoicing clearance and full-payment confirmation should be separate actions. Recommended: separate, because invoicing clearance happens earlier in the process while full payment is mandatory before RTO.
5. Required customer/RTO documents and whether each is mandatory for all models/branches.
6. Exact meaning and format of Passing Over document and passing number.
7. Whether tax payment amount must be recorded, in addition to document number/date and evidence.
8. Whether PDI needs item-level accessory issue tracking or a single confirmation.
9. Whether HSRP request reference and proof-photo count/type are mandatory.
10. Branch list, business line mapping, user/group list, and escalation SLAs.
11. Retention policy and whether original uncompressed files must be retained.
12. Whether manager override is allowed for each transition or only selected stages.

---

# Part VI — Master Coding-Assistant Prompt

The following prompt is intended to be pasted into a coding assistant (for example, an AI coding IDE). It instructs the assistant to build the application from this specification. Keep this Markdown document in the project repository as the source of truth.

## 36. Master prompt

```text
You are a principal product engineer, solution architect, senior UX engineer, and application security engineer. Build a production-quality, mobile-first Progressive Web App named:

Yash Honda Booking & Delivery Management

Client: Yash Honda, Pune
Implementation partner: Swaniki

SOURCE OF TRUTH
Treat the complete BRD, PRD, data model, business rules, and design system in this document as the product source of truth. Do not silently remove requirements. If a requirement is ambiguous, implement it as a configurable setting or create a clearly documented TODO/decision record. Do not invent business definitions for EX SR, STD, HP, or FIN WISE.

PRODUCT PURPOSE
Build an internal employee application that tracks a two-wheeler booking from creation through Accounts clearance, EDP invoice/document processing, RTO passing, RTO tax payment, tax receipt, PDI, HSRP request/plate receipt, and finally Ready for Delivery.

NON-NEGOTIABLE CLIENT DECISIONS
1. Booking creators may be authorised Sales, Back Office, or Management users.
2. Receipts are generated in an existing external tool. Do not build receipt generation, receipt printing, receipt editing, or receipt-system integration in this release. Store receipt references, amounts, dates, and proof files for Accounts verification.
3. All booking payments must be verified as fully paid by Accounts before RTO initiation. Only verified receipt amounts count.
4. HSRP fitment is out of scope. Track only request initiation and number-plate receipt with proof photographs.
5. Final operational sequence: PDI -> HSRP -> Ready for Delivery.
6. No inventory, stock allocation, chassis number, or engine number management.
7. No customer delivery signature, acknowledgement, or handover checklist. Final state is Ready for Delivery.
8. Internal users only. Do not build a customer portal.
9. Workflow stages, transitions, group ownership, requirements, and conditions must be configurable.
10. Basic offline read/draft capability is required, but approvals, payment verification, and sensitive stage transitions must be online-only.
11. Applicable documents should be compressed/validated to a 250 KB target/limit. Do not make PDFs unreadable merely to meet the size limit; provide an authorised exception route if configured.

RECOMMENDED STACK
- Next.js with TypeScript.
- Tailwind CSS and shadcn/ui.
- Supabase PostgreSQL, Auth, and private Storage, unless the repository already has an approved equivalent.
- Vercel hosting.
- Zod/shared schema validation.
- React Hook Form or equivalent.
- TanStack Table for desktop data grids.
- PWA manifest and service worker.
- Playwright for end-to-end tests; unit/component tests for business logic.
First inspect the existing repository, package manager, framework, conventions, and current implementation. Do not overwrite working project structure or change stack without explaining why. If the repository is empty, scaffold the recommended stack.

ENGINEERING APPROACH
Work in small, verifiable phases. Before implementation:
1. Inspect repository and report current state.
2. Create an implementation plan and route/component map.
3. Create typed domain models and database migrations.
4. Implement authentication and access control before business screens.
5. Implement business rules in server-side services/database transactions, never only in the browser.
6. Add automated tests for every critical gate.
7. Run lint, typecheck, tests, and production build after each major phase.
8. Keep README, environment example, migrations, seed scripts, and setup instructions current.

DESIGN DIRECTION
Create a premium, clean, light-first operational interface. Use a restrained Honda-inspired red accent (initial token #CC0000, subject to approved brand assets), neutral grey surfaces, clear typography, subtle borders, and generous spacing. Do not approximate or redraw official Honda/Yash Honda logos; use supplied approved assets or a text placeholder. Avoid generic ERP clutter, overuse of gradients, oversized decorative graphics, and dense mobile tables.

Responsive requirements:
- Mobile-first, starting at 360px width.
- Mobile bottom navigation: Home, Bookings, My Queue, Reports, More.
- Desktop compact left sidebar and top bar.
- Mobile lists become cards; filters open in bottom sheets.
- Booking detail uses progressive disclosure: Overview, Payments, Documents, Workflow, Activity.
- Sticky primary action on mobile when appropriate.
- Every task card must show booking ID, customer/model, current stage, pending age, assigned group/user, blocker, and next action.
- Use accessible labels, focus states, keyboard navigation, and AA-oriented contrast.

CORE NAVIGATION / SCREENS
Build:
- Sign in and account recovery.
- Employee Home / My Tasks.
- Booking list with search/filter/sort.
- New/Edit Booking.
- Booking Detail.
- Payment Ledger and Receipt Verification.
- Accounts Invoicing Clearance Queue.
- EDP Queue and document upload.
- Back Office RTO Queue.
- Accounts RTO Tax Payment Queue.
- Back Office Tax Receipt Queue.
- PDI Queue and PDI detail.
- HSRP Queue and HSRP detail.
- Ready for Delivery list.
- Management Dashboard.
- Pending Bookings for Invoices report.
- Pending RTO Tax Payments report.
- Pending HSRP Orders report.
- Notifications.
- Admin: Users, Groups, Permissions, Branches, Vehicle Models, Accessories, Document Types, Workflow Builder, SLA/Settings, Audit Log.

BOOKING CREATION
Allow authorised Sales, Back Office, and Management users to create bookings.
Capture:
- Booking ID (system-generated), booking date, branch, RedWing/BigWing business line.
- Customer name, mobile, address.
- Vehicle model and colour.
- Sales executive.
- Created by (derive from authenticated user).
- Passed by/approved by only where business process requires it.
- Financial components: EX SR, INS AMT, STD, ACC AMT, HP, COATING, HELMETS, MISC.
- Total Due calculated from configured included components.
- Notes.
Do not expand EX SR, STD, or HP. Make labels and component inclusion configurable. Use decimal/numeric money types, never floating-point.

RECEIPT LEDGER
A booking supports multiple receipt references.
Capture existing receipt reference/number, date, amount, optional payment mode, and proof attachment.
The app does not create the receipt.
Accounts can set each receipt to Pending, Verified, Rejected, or Clarification Required, with remarks/reason and verifier/time.
Show:
- Total Due
- Total Recorded
- Pending Verification
- Total Verified
- Outstanding
- Excess
Compute on the server:
Total Verified = sum of amounts whose current effective verification state is Verified.
Outstanding = max(Total Due - Total Verified, 0).
Payment Complete = Total Verified >= Total Due.
Do not count unverified, rejected, or clarification-required amounts.

CRITICAL PAYMENT GATE
RTO initiation MUST be rejected server-side unless:
- Total Due exists and is valid.
- Verified payment total >= Total Due.
- An authorised Accounts user explicitly confirmed fully paid.
- Required EDP documents and configured RTO prerequisites are complete.
- No blocking payment discrepancy remains.
Display the reason when blocked. Do not rely on hidden/disabled UI buttons as security. Test attempts to bypass this through direct API calls.

WORKFLOW
Implement a data-driven workflow engine. Do not hard-code the whole process as nested if/else statements.
Baseline lifecycle:
1. Booking and financial components.
2. Receipt references and customer/RTO documents.
3. Accounts invoicing clearance: Approve for Invoicing / Return for Correction / Request Clarification.
4. EDP: Sales Invoice PDF, Insurance PDF, Form 21 PDF, Accessories Invoice PDF; accessories catalogue/selection.
5. Full-payment Accounts confirmation before RTO.
6. Back Office RTO passing: passing number and Passing Over upload.
7. Accounts RTO tax payment: document/reference number, date, evidence.
8. Back Office tax receipt upload.
9. PDI: accessories issued as per invoice, inspection; Ready or Rectification Required.
10. HSRP request initiated.
11. HSRP plate received and proof photographs uploaded.
12. Ready for Delivery.
PDI must precede HSRP. Ready for Delivery requires PDI Ready and HSRP Plate Received, plus configured proof requirements.
Do not create HSRP fitment status.

Workflow admin must configure stages, transitions, owner groups, required fields/documents, conditions, SLA, and notifications. Version workflow definitions. Pin each booking to a workflow version. Any transition must be validated server-side and recorded atomically with task creation, workflow event, and notification.

DEPARTMENT QUEUES
Sales: bookings created/owned by the user, drafts, returned bookings, submit-to-Accounts action.
Back Office: configured booking/amount work, RTO passing, tax receipt, HSRP request/receipt.
Accounts Queue A: receipt verification and invoicing clearance.
Accounts Queue B: RTO tax payment.
EDP: Accounts-cleared bookings awaiting required documents.
PDI: tax-receipt-complete bookings awaiting PDI.
Management: permitted all-booking view, dashboard, reports.
Users can belong to multiple groups. A user should see the union of their permitted queues without duplicate task rows.

REPORTS
1. Pending bookings for invoices: model-wise, sales-executive-wise, and configurable finance-wise grouping (do not invent FIN WISE meaning). Include booking date, customer, Total Due, Total Verified, Outstanding, Accounts state, EDP state, pending owner, pending reason, and ageing.
2. Pending RTO tax payments: Passing Over uploaded/tax payment not recorded; tax payment recorded/tax receipt not uploaded. Include passing number, dates, pending owner, ageing.
3. Pending HSRP orders: PDI ready/HSRP not initiated; request initiated/plate not received; plate received/proof missing if mandatory. Include request/received dates and ageing.
All reports need filters, sorting, drill-down, export permission checks, and branch scope enforcement.

DASHBOARD
Management KPIs:
- Active bookings.
- New bookings today.
- Ready for Delivery this month.
- Awaiting delivery.
- Overdue bookings.
- Average booking-to-ready duration.
Show department pipeline counts, pending/overdue by department, and exception lists.
Filters: date range, branch, RedWing/BigWing, model, stage, employee/sales executive, pending/overdue/completed.

DOCUMENTS
Use private storage only.
Store document metadata in PostgreSQL and binary in object storage.
Use short-lived signed upload/download URLs.
Version every replacement; preserve uploader, time, filename, MIME, size, checksum, category, and booking link.
Compress images in the browser. Optimise PDFs without destroying text legibility. Validate MIME and file signature server-side.
Target/limit 250 KB for configured document categories. If the limit cannot be achieved without unreadable output, stop and show a clear error/authorised exception route; never silently degrade.
Do not expose permanent public file URLs or storage service keys in the browser.
Consider malware scanning before cross-department access.

SECURITY
- Managed authentication; no public registration by default.
- Multi-group membership and granular permission keys.
- Server-side authorisation on every read/write and database RLS or equivalent.
- Branch/business-line scoping.
- Private storage and signed URLs.
- No service-role secrets in client bundles.
- Audit all material actions, overrides, permissions, financial changes, document changes, and transitions.
- Normal users cannot hard-delete bookings.
- Manager override requires explicit permission and reason.
- Keep customer personal data out of push notification content.
- Include client-approved internal-use/privacy notice placeholders; do not claim legal compliance without client/legal review.

OFFLINE/PWA
- Cache app shell and safe static assets.
- Basic permitted cached read access with last-synced timestamp.
- Draft capture with IndexedDB only where necessary.
- Show Offline, Pending Sync, Synced, and Sync Failed states.
- Idempotent sync; visible conflict handling.
- No offline approvals, receipt verification, fully-paid confirmation, tax payment completion, PDI Ready, HSRP received, or Ready for Delivery.
- Add manifest, icons, standalone display, service worker, offline fallback, and update handling.

AUDIT
Log actor, action, entity, timestamp, material before/after values, reason/remarks, source, and correlation ID. Audit records should be append-only to normal application users.

DATA MODEL
Implement relational tables for:
profiles, groups, user_groups, permissions, group_permissions, branches,
business_lines, vehicle_models, vehicle_colours, accessory_catalogue, document_types,
customers, bookings, booking_price_components, booking_financial_snapshots,
booking_receipts, receipt_verifications,
workflow_templates, workflow_versions, workflow_stages, workflow_transitions,
workflow_transition_conditions, booking_workflows, tasks, task_assignments,
task_comments, sla_rules, workflow_events,
invoice_records, invoice_accessories, rto_records, tax_payments,
pdi_records, pdi_accessory_issues, hsrp_records,
documents, document_versions, notifications, audit_logs, system_settings.
You may refine the schema, but preserve all domain capabilities and constraints. Add foreign keys, indexes, check constraints, unique constraints, timestamps, and appropriate deletion rules. Use database migrations and seed scripts.

SUGGESTED PERMISSION KEYS
booking.create, booking.view, booking.view_all, booking.edit_draft,
booking.edit_financials, booking.submit_accounts, booking.cancel, booking.reopen,
receipt.add, receipt.view, receipt.verify, accounts.invoice_clear, accounts.confirm_fully_paid,
edp.process, document.upload, document.view, document.download, rto.process,
accounts.tax_payment, backoffice.tax_receipt, pdi.process, hsrp.update,
booking.mark_ready_for_delivery, reports.view, reports.export,
users.manage, groups.manage, permissions.manage, workflow.manage, audit.view, settings.manage.
Do not assume a permission from a UI role label; enforce explicit permission checks.

TESTING REQUIREMENTS
Write automated tests for:
- Multi-group access and permission boundaries.
- Booking creator access for Sales, Back Office, and Management.
- Total Due calculation.
- Multiple receipts and all payment total calculations.
- Receipt verification/rejection/clarification.
- RTO blocked when verified payment < Total Due.
- RTO blocked when Accounts has not explicitly confirmed fully paid.
- RTO blocked when required EDP documents are missing.
- EDP blocked before Accounts invoicing clearance.
- Tax payment and tax receipt hand-offs.
- PDI blocked before tax receipt.
- HSRP blocked before PDI Ready.
- Ready for Delivery blocked until PDI Ready and HSRP plate received.
- Branch scope and document access.
- Workflow version pinning.
- Offline actions cannot execute sensitive transitions.
- Audit event creation for every material action.
Use database integration tests for critical business rules and Playwright end-to-end tests for full department journeys.

DELIVERABLES
1. Working Next.js application.
2. Database migrations and seed data.
3. Environment variable example with descriptions and no real secrets.
4. README with local setup, deployment, and admin bootstrap.
5. Role/group/permission matrix.
6. Workflow configuration seed.
7. Automated tests.
8. Responsive PWA.
9. Error handling and monitoring hooks.
10. A concise implementation status report listing completed requirements, incomplete requirements, assumptions, and open client decisions.

EXECUTION RULES
- First inspect the repository; do not blindly scaffold over existing work.
- Build a coherent end-to-end vertical slice before polishing every screen.
- Do not use mock data as if it were production data. Clearly label seed/demo data.
- Do not fake successful uploads, payment verification, approvals, or transitions.
- Never bypass server validation for convenience.
- Do not silently make unresolved business decisions. Keep them configurable and document them.
- After each phase, run checks and report actual results.
- Prioritise correctness, security, auditability, and mobile usability over visual effects.
```

---

# Appendix A — Initial role-to-permission matrix (proposed)

This is a starting matrix, not a final client-approved access policy. Administrators should be able to change it.

| Capability | Sales | Back Office | Accounts | EDP | PDI | Management | Admin |
|---|---:|---:|---:|---:|---:|---:|---:|
| Create booking | Yes | Yes | No by default | No | No | Yes | Configurable |
| View permitted bookings | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Edit booking draft | Own/permitted | Permitted | No | No | No | Yes | Yes |
| Add receipt reference | Yes | Configurable | Configurable | No | No | Yes | Yes |
| Verify receipt | No | No | Yes | No | No | Only if separately granted | Yes |
| Accounts invoicing clearance | No | No | Yes | No | No | Only if separately granted | Yes |
| Confirm fully paid | No | No | Yes | No | No | Only if separately granted | Yes |
| Upload EDP documents | No | No | No | Yes | No | Only if separately granted | Yes |
| RTO passing | No | Yes | No | No | No | Only if separately granted | Yes |
| RTO tax payment | No | No | Yes | No | No | Only if separately granted | Yes |
| Tax receipt upload | No | Yes | No | No | No | Only if separately granted | Yes |
| PDI processing | No | No | No | No | Yes | Only if separately granted | Yes |
| HSRP request/receipt | No | Yes | No | No | No | Only if separately granted | Yes |
| Mark Ready for Delivery | No | Configurable | No | No | No | Configurable | Yes |
| View reports | Own/limited | Department | Finance | Department | Department | Yes | Yes |
| Manage workflow/users | No | No | No | No | No | Optional | Yes |

# Appendix B — Initial UI copy

- “My Tasks”
- “Bookings”
- “Pending with Accounts”
- “Awaiting Receipt Verification”
- “Approved for Invoicing”
- “OK to Invoice”
- “Payment Verification Required”
- “Fully Paid — Accounts Confirmed”
- “Ready for RTO”
- “Passing Over Uploaded”
- “Awaiting RTO Tax Payment”
- “Tax Receipt Required”
- “Ready for PDI”
- “PDI Ready”
- “HSRP Request Initiated”
- “HSRP Plate Received”
- “Ready for Delivery”

# Appendix C — Important implementation cautions

1. Do not conflate Accounts invoicing clearance with fully-paid confirmation. They occur at different points in the client process; full payment is explicitly required before RTO.
2. Do not treat receipt upload as payment verification.
3. Do not make RTO available merely because a green UI badge is displayed; enforce the gate on the server.
4. Do not make HSRP fitment a stage.
5. Do not add stock/chassis/engine tracking or customer handover signature to the initial scope.
6. Do not permanently overwrite documents or financial snapshots.
7. Do not invent meanings for undefined client abbreviations.
8. Keep the workflow configurable, but keep employee screens simple.

---

# Appendix D — Deferred features

- **Automatic document edge detection (Adobe Scan-style corner detection)** — deferred to a later phase. It is technically achievable in a PWA with OpenCV.js (WASM) or a commercial SDK, but corner accuracy cannot be guaranteed under poor lighting, glare, cluttered backgrounds or low-resolution cameras. Because incorrect corners would damage trust in a document-evidence workflow, the feature will only be built with an automatic-detection step followed by a visible user confirmation/adjustment of the four corners, plus a fallback to a plain photo when confidence is low. The current release uses manual **Camera / Gallery / Files** upload only.

- **OCR (optical character recognition)** — parked by the client and explicitly **out of scope for Phases 1–5**. It is to be revisited only after Phase 5, during the webapp enrichment review. Candidate uses identified for that later review: using recognition confidence as a compression legibility guard; suggesting field values from Passing Over, tax receipts and receipt proofs (always with mandatory human confirmation and never auto-committing financial values); document-type sanity checks; and access-controlled search over document contents. Constraints for any future pilot: validate against real client documents, set a field-level accuracy bar for suggested values, prefer on-device processing for privacy, apply the same masking/PII rules to OCR output, and obtain client approval before any cloud OCR service receives customer documents. OCR must never become an automatic payment-verification or workflow-gate decision.
