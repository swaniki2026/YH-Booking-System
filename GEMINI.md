# Yash Honda BS Desk — Mandatory Design & Engineering Standards

Every build, edit, component, modal, and CSS rule in this workspace **MUST** follow ALL rules below automatically without the user repeating them:

1. **Global `S / M / L` Font Scaling (`--yh-scale`):**
   - Always use `calc(Xpx * var(--yh-scale))` for **all** `font-size` / `fontSize` values (cards, pills, badges, buttons, tables, modals, tabs, dropdowns, mobile screens).
   - Never hardcode static pixel font sizes like `fontSize: 12` or `font-size: 13px;`.

2. **Thin, Crisp Typography:**
   - Always use `font-family: var(--yh-font)`.
   - Use light/crisp weights: **`400` / `500` / `600`** (avoid heavy `700` / `800` / `900` weights and thick `1.5px+` borders; prefer crisp `1px` borders).

3. **No-Scroll / Viewport-Fit Layouts & Safe Modals:**
   - Keep screens and popups fitted inside `100dvh` with pinned headers/footers and minimal scrolling.
   - Always close modal backdrops on **`onMouseDown`** (not `onClick`), so dragging a text selection outside a modal never closes it.

4. **No Dummy or Prefilled Values:**
   - Never invent dummy values (no random chassis numbers, fake phone numbers, fake names, or prefilled PIN/age/nominee).
   - Use blank inputs with light grey `e.g. ...` placeholders, or `0` with auto-select on focus (`onFocus={(e) => e.currentTarget.select()}`).

5. **Custom UI Controls Only:**
   - Never use native `window.alert()`, `window.confirm()`, or `<input type="date">`.
   - Always use `<ConfirmDialog />` (`uiConfirm` / `uiAlert`) and `<DatePicker />`.

6. **Always Pull Live Master Data:**
   - Locations/branches must come **strictly from active entries in Locations Master** (never mixed with stale text from old bookings), sorted dynamically by **booking count descending**.
   - Accessories on new bookings (Desktop & Mobile) must pull **live from `accessoryMaster`** (with `SRV ₹1,000` inside Standard Accessories, checked by default, editable `₹` amounts, and `FOC` toggle).
   - Locations segment values are strictly **`RedWing`** or **`BigWing`** (no `Primary RTO`).

7. **Workflow & Security Rules:**
   - Clicking any booking always opens **Tab 1 (Customer Details)**.
   - New Booking starts directly on **Tab 1** (auto-saves once `First Name` + `10-digit Mobile` are entered, blocked by the Duplicate Phone popup if the mobile already exists).
   - Bulk **User Excel** import is **create-only** (never overwrites existing users).
   - **Never** mention Super Admin anywhere in the UI, and keep the `/login` gate **OFF** until the client's `User-Excel.xlsx` is imported.
   - Excel names stay distinct: **`User-Excel.xlsx`** vs **`Model-Excel.xlsx`**.

8. **Explicit Approval Before Building / Pushing:**
   - Never modify app code during `/plan` or mock reviews, and never commit/push to `main` without explicit user approval (e.g., `"push it"`, `"go ahead"`).
