"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  createBooking, getModelDefaults, searchCustomerByMobile, searchCustomersByMobilePrefix,
  type BookingFormState, type CustomerLookup, type CustomerSuggestion,
} from "@/app/actions/bookings";
import { BRANCHES, BUSINESS_LINES, COMPONENTS } from "@/lib/types";
import { CompressedUpload } from "@/components/uploads/compressed-upload";

const initial: BookingFormState = {};
const CONSENT = "Customer consent (v1 — pending client legal approval): I confirm the customer has been informed that copies of their Aadhaar/identity proof, address proof and registration documents will be scanned, compressed and stored privately in this system solely to process booking, invoicing and vehicle registration; that access is restricted to authorised staff and logged; that the compressed working copy is retained and originals are not kept; and that the dealership has obtained the customer's written consent and necessary sign-off before upload. The customer may request access to or deletion of their documents subject to legal retention requirements.";

export function BookingForm({ models, colours, financiers, limits }: { models: string[]; colours: string[]; financiers: string[]; limits: Record<string, number> }) {
  const [state, action, pending] = useActionState(createBooking, initial);
  const [finance, setFinance] = useState<"cash" | "finance">("cash");
  const [accessories, setAccessories] = useState([{ name: "", price: "0", foc: false }]);
  const [amounts, setAmounts] = useState<Record<string, string>>(() => Object.fromEntries(COMPONENTS.map((c) => [c.key, "0"])));
  const [model, setModel] = useState(models[0] ?? "");
  const [searchMobile, setSearchMobile] = useState("");
  const [prefill, setPrefill] = useState<CustomerLookup | null>(null);
  const [prefillKey, setPrefillKey] = useState(0);
  const [searchMessage, setSearchMessage] = useState("");
  const [searching, startSearch] = useTransition();
  const [suggestions, setSuggestions] = useState<CustomerSuggestion[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const lookupBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (lookupBoxRef.current && !lookupBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    const digits = searchMobile.replace(/\D/g, "");
    if (digits.length < 1) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setSuggestLoading(true);
      searchCustomersByMobilePrefix(digits)
        .then((rows) => {
          if (cancelled) return;
          setSuggestions(rows);
          setActiveIndex(-1);
          setSuggestLoading(false);
        })
        .catch(() => {
          if (!cancelled) {
            setSuggestions([]);
            setSuggestLoading(false);
          }
        });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchMobile]);

  function applySuggestion(match: CustomerSuggestion) {
    setSearchMobile(match.mobile);
    setPrefill(match);
    setPrefillKey((k) => k + 1);
    setDropdownOpen(false);
    setActiveIndex(-1);
    if (match.model) setModel(match.model);
    if (match.financier) setFinance("finance");
    setSearchMessage(`Loaded ${match.name || match.mobile} (${match.source}).`);
  }

  useEffect(() => {
    if (!model) return;
    getModelDefaults(model).then((defaults) => {
      if (defaults) setAmounts((prev) => ({ ...prev, ...defaults }));
    });
  }, [model]);

  const modelOptions = useMemo(
    () => prefill?.model && !models.includes(prefill.model) ? [prefill.model, ...models] : models,
    [models, prefill]
  );
  const colourOptions = useMemo(
    () => prefill?.colour && !colours.includes(prefill.colour) ? [prefill.colour, ...colours] : colours,
    [colours, prefill]
  );
  const financierOptions = useMemo(
    () => prefill?.financier && !financiers.includes(prefill.financier) ? [prefill.financier, ...financiers] : financiers,
    [financiers, prefill]
  );

  const liveTotal = useMemo(() => {
    const base = COMPONENTS.reduce((s, c) => s + (Number(amounts[c.key]) || 0), 0);
    const acc = accessories.filter((a) => !a.foc).reduce((s, a) => s + (Number(a.price) || 0), 0);
    return base + acc + (finance === "finance" ? 500 : 0);
  }, [amounts, accessories, finance]);

  function handleSearch() {
    setSearchMessage("");
    const digits = searchMobile.replace(/\D/g, "");
    if (!/^\d{10}$/.test(digits)) {
      setPrefill(null);
      setPrefillKey((k) => k + 1);
      setSearchMessage("Enter a valid 10-digit mobile number.");
      return;
    }
    startSearch(async () => {
      try {
        const match = await searchCustomerByMobile(digits);
        setSearchMobile(digits);
        setPrefill(match);
        setPrefillKey((k) => k + 1);
        if (!match) {
          setSearchMessage("No previous customer found for this number. Enter the details below.");
          return;
        }
        if (match.model) setModel(match.model);
        if (match.financier) setFinance("finance");
        setSearchMessage("Customer details loaded from a previous booking or quote.");
      } catch {
        setPrefill(null);
        setPrefillKey((k) => k + 1);
        setSearchMessage("Search failed. Please try again.");
      }
    });
  }

  return (
    <div className="space-y-2">
      <form action={action} className="space-y-2">
        <div className="grid gap-2 lg:grid-cols-12">
          <section className="card relative z-30 lg:col-span-5">
            <div className="eyebrow red mb-2">1 · Find customer</div>
            <div className="flex items-end gap-2" ref={lookupBoxRef}>
              <input type="hidden" name="customer_mobile" value={searchMobile} />
              <div className="field relative min-w-0 flex-1">
                <label htmlFor="customer-lookup-input">Mobile number</label>
                <input
                  id="customer-lookup-input"
                  name="customer_lookup_search"
                  type="search"
                  inputMode="numeric"
                  autoComplete="new-password"
                  data-lpignore="true"
                  data-form-type="other"
                  maxLength={10}
                  value={searchMobile}
                  onFocus={() => { if (searchMobile.length >= 1) setDropdownOpen(true); }}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    setSearchMobile(val);
                    if (val.length < 1) {
                      setSuggestions([]);
                      setActiveIndex(-1);
                      setDropdownOpen(false);
                      setSuggestLoading(false);
                    } else {
                      setDropdownOpen(true);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (!dropdownOpen || suggestions.length === 0) return;
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setActiveIndex((i) => Math.min(suggestions.length - 1, i + 1));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setActiveIndex((i) => Math.max(0, i - 1));
                    } else if (e.key === "Enter" && activeIndex >= 0) {
                      e.preventDefault();
                      applySuggestion(suggestions[activeIndex]);
                    } else if (e.key === "Escape") {
                      setDropdownOpen(false);
                    }
                  }}
                  placeholder="Type mobile number…"
                  className="input"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-controls="customer-mobile-suggestions"
                  aria-expanded={dropdownOpen && searchMobile.length >= 1}
                />
                {dropdownOpen && searchMobile.length >= 1 ? (
                  <ul
                    id="customer-mobile-suggestions"
                    role="listbox"
                    className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-auto rounded-lg border border-line bg-surface shadow-xl"
                  >
                    {suggestLoading && suggestions.length === 0 ? (
                      <li className="px-3 py-2 text-xs text-muted">Searching matching numbers…</li>
                    ) : suggestions.length === 0 ? (
                      <li className="px-3 py-2 text-xs text-muted">No matching numbers found in database.</li>
                    ) : (
                      suggestions.map((s, idx) => (
                        <li
                          key={`${s.mobile}-${s.source}`}
                          role="option"
                          aria-selected={idx === activeIndex}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applySuggestion(s);
                          }}
                          className={`flex cursor-pointer items-center justify-between gap-2 border-b border-line-soft px-3 py-1.5 text-xs last:border-0 ${idx === activeIndex ? "bg-brand-soft text-heading" : "hover:bg-sunken"}`}
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-heading num">{s.mobile}</div>
                            <div className="truncate text-[11px] text-muted">
                              {s.name || "Unnamed"}{s.surname ? ` ${s.surname}` : ""}{s.model ? ` · ${s.model}` : ""}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-sunken px-2 py-0.5 text-[10px] font-semibold uppercase text-muted">
                            {s.source}
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                ) : null}
              </div>
              <button type="button" className="btn primary shrink-0" onClick={handleSearch} disabled={searching}>{searching ? "Searching…" : "Search"}</button>
            </div>
            {searchMessage ? <p className={`mt-1 text-[11px] ${prefill ? "text-brand" : "text-muted"}`} role="status">{searchMessage}</p> : null}
          </section>

          <section className="card lg:col-span-7">
            <div className="eyebrow red mb-2">2 · Booking identity</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              <div className="field"><label>Booking no.</label><input value="Auto" disabled className="input" /></div>
              <div className="field"><label>Date</label><input name="booking_date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" /></div>
              <div className="field"><label>Branch</label><select name="branch" className="input">{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select></div>
              <div className="field"><label>Line</label><select name="business_line" className="input">{BUSINESS_LINES.map((b) => <option key={b}>{b}</option>)}</select></div>
              <div className="field"><label>Delivery date</label><input name="delivery_committed_date" type="date" className="input" /></div>
            </div>
          </section>
        </div>

        <section className="card" key={prefillKey}>
          <div className="eyebrow red mb-2">3 · Customer</div>
          <div className="fg4">
            <div className="field"><label>First name</label><input name="customer_name" defaultValue={prefill?.name ?? ""} className="input" /></div>
            <div className="field"><label>Surname</label><input name="customer_surname" defaultValue={prefill?.surname ?? ""} className="input" /></div>
            <div className="field"><label>Father&apos;s name</label><input name="father_name" defaultValue={prefill?.father_name ?? ""} className="input" /></div>
            <div className="field"><label>Age</label><input name="age" type="number" defaultValue={prefill?.age ?? ""} className="input" /></div>
            <div className="field"><label>Email</label><input name="customer_email" type="email" defaultValue={prefill?.email ?? ""} className="input" /></div>
            <div className="field"><label>PIN code</label><input name="pincode" defaultValue={prefill?.pincode ?? ""} className="input" /></div>
            <div className="field"><label>City</label><input name="city" defaultValue={prefill?.city ?? ""} className="input" /></div>
            <div className="field"><label>Address</label><input name="address" defaultValue={prefill?.address ?? ""} className="input" /></div>
          </div>
        </section>

        <div className="grid gap-2 lg:grid-cols-12">
          <section className="card lg:col-span-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="eyebrow red">4 · Payment &amp; vehicle</div>
              <div className="seg">
                <button type="button" className={`chip !py-1 !px-2.5 !text-[11px] ${finance === "cash" ? "active" : ""}`} onClick={() => setFinance("cash")}>Cash</button>
                <button type="button" className={`chip !py-1 !px-2.5 !text-[11px] ${finance === "finance" ? "active" : ""}`} onClick={() => setFinance("finance")}>Finance</button>
              </div>
            </div>
            <input type="hidden" name="finance_mode" value={finance} />
            <div className="fg">
              <div className="field"><label>Model</label><select name="model" className="input" value={model} onChange={(e) => setModel(e.target.value)}>{modelOptions.map((m) => <option key={m}>{m}</option>)}</select></div>
              <div className="field"><label>Colour</label><select name="colour" className="input" key={`colour-${prefillKey}`} defaultValue={prefill?.colour ?? ""}>{colourOptions.map((c) => <option key={c}>{c}</option>)}</select></div>
              {finance === "finance" ? <div className="field col-span-2"><label>Financier</label><select name="financier" className="input" key={`financier-${prefillKey}`} defaultValue={prefill?.financier ?? ""}><option value="">— Select —</option>{financierOptions.map((f) => <option key={f}>{f}</option>)}</select></div> : null}
            </div>
            {finance === "finance" ? <div className="greenbox mt-2 !py-1.5 !text-[11px]">₹500 HP charge added automatically and editable.</div> : null}
          </section>

          <section className="card lg:col-span-7">
            <div className="eyebrow red mb-2">5 · Financial components</div>
            <div className="fg4">
              {COMPONENTS.map((c) => (
                <div className="field" key={c.key} title={c.label}>
                  <label>{c.short}</label>
                  <input name={`amount_${c.key}`} inputMode="decimal" value={amounts[c.key]}
                    onChange={(e) => setAmounts({ ...amounts, [c.key]: e.target.value })} className="input" />
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="grid gap-2 lg:grid-cols-12">
          <section className="card lg:col-span-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="eyebrow red">6 · Optional accessories</div>
              <button type="button" className="btn ghost sm !h-6 !px-2 !text-[11px]" onClick={() => setAccessories([...accessories, { name: "", price: "0", foc: false }])}>+ Add item</button>
            </div>
            <div className="space-y-1.5">
              {accessories.map((a, i) => (
                <div key={i} className="grid grid-cols-12 items-end gap-2">
                  <div className="field col-span-6"><label>Item</label><input name="accessory_name" value={a.name} placeholder="Item name" onChange={(e) => setAccessories(accessories.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} className="input" /></div>
                  <div className="field col-span-3"><label>Price</label><input name="accessory_price" inputMode="decimal" value={a.price} onChange={(e) => setAccessories(accessories.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} className="input" /></div>
                  <label className="chk col-span-3 pb-1.5 text-xs"><input type="checkbox" name="accessory_foc" checked={a.foc} onChange={(e) => setAccessories(accessories.map((x, j) => j === i ? { ...x, foc: e.target.checked } : x))} /> FOC</label>
                </div>
              ))}
            </div>
          </section>

          <section className="card lg:col-span-7">
            <div className="eyebrow red mb-2">7 · Identity &amp; registration documents</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              <div className="field"><label>Booking form</label><CompressedUpload name="booking_form" accept="application/pdf,image/*" limitKb={limits["Booking form"] ?? 200} category="Booking form" refHint={searchMobile} /></div>
              <div className="field"><label>PAN card</label><CompressedUpload name="pan_card" accept="application/pdf,image/*" limitKb={limits["PAN card"] ?? 200} category="PAN card" refHint={searchMobile} /></div>
              <div className="field"><label>Aadhaar card</label><CompressedUpload name="aadhaar_card" accept="application/pdf,image/*" limitKb={limits["Aadhaar / identity proof"] ?? 200} category="Aadhaar / identity proof" refHint={searchMobile} /></div>
              <div className="field"><label>Electricity bill</label><CompressedUpload name="electricity_bill" accept="application/pdf,image/*" limitKb={limits["Electricity bill"] ?? 200} category="Electricity bill" refHint={searchMobile} /></div>
              <div className="field"><label>Water bill</label><CompressedUpload name="water_bill" accept="application/pdf,image/*" limitKb={limits["Water bill"] ?? 200} category="Water bill" refHint={searchMobile} /></div>
            </div>
            <label className="chk mt-2 text-[11px] leading-snug"><input type="checkbox" name="consent" /> {CONSENT}</label>
          </section>
        </div>

        <section className="card flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <div><div className="eyebrow">Customer</div><div className="text-xs font-bold text-heading">{state?.error ? "—" : prefill?.name || "As entered"}</div></div>
            <div><div className="eyebrow">Mode</div><div className="text-xs font-bold text-heading">{finance === "finance" ? "Finance" : "Cash"}</div></div>
            <div><div className="eyebrow green">Live total</div><div className="text-base font-bold text-brand num">₹{liveTotal.toLocaleString("en-IN")}</div></div>
            <label className="chk text-xs"><input type="checkbox" name="send_whatsapp" defaultChecked /> WhatsApp confirmation</label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn ghost sm" disabled title="Available after initial release">Print</button>
            <button type="button" className="btn ghost sm" disabled title="Available after initial release">Email</button>
            <button type="button" className="btn ghost sm" disabled title="Available after initial release">WhatsApp</button>
            <button type="submit" disabled={pending} className="btn primary">{pending ? "Saving…" : "Create booking"}</button>
          </div>
        </section>

        {state.error ? <p className="text-center text-xs text-danger" role="alert">{state.error}</p> : null}
      </form>
    </div>
  );
}
