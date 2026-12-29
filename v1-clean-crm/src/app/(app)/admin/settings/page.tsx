import Image from "next/image";
import { saveCompanyProfile } from "@/app/actions/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const supabase = createAdminClient();
  const { data: settings } = await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle();
  const s = settings ?? {};
  let logoUrl: string | null = null;
  if (s.logo_path) {
    const { data } = await supabase.storage.from("company").createSignedUrl(String(s.logo_path), 3600);
    logoUrl = data?.signedUrl ?? null;
  }
  const field = (name: string, label: string, value: unknown, type = "text") => (
    <div className="field"><label>{label}</label><input name={name} type={type} defaultValue={String(value ?? "")} className="input" /></div>
  );
  return (
    <form action={saveCompanyProfile} className="adminStack">
      <div><h1 className="m-0 text-xl font-bold text-heading">Company profile</h1><p className="mb-0 mt-1 text-xs text-muted">Branding, locations, GST, bank, RTO and finance details</p></div>

      <section className="card">
        <div className="eyebrow">Identity &amp; branding</div>
        <div className="adminGrid mt-3">
          {field("company_name", "Company name", s.company_name)}
          {field("gst_number", "GST number", s.gst_number ?? s.gstin)}
          {field("pan", "PAN", s.pan)}
          {field("tan", "TAN", s.tan)}
          {field("phone", "Phone", s.phone)}
          {field("email", "Email", s.email, "email")}
          {field("website", "Website", s.website)}
          <div className="field"><label>Logo</label><div className="upload">{logoUrl ? <Image src={logoUrl} alt="Logo" width={80} height={60} unoptimized /> : <Image src="/brand/honda-logo.svg" alt="Honda" width={80} height={60} />}<input type="file" name="logo" accept="image/*" className="input mt-2" /></div></div>
        </div>
        <div className="field mt-3"><label>Registered address</label><textarea name="address" className="input" defaultValue={String(s.address ?? "")} /></div>
        <div className="adminGrid mt-3">
          {field("city", "City", s.city)}{field("state", "State", s.state)}{field("pincode", "PIN code", s.pincode)}
        </div>
        <div className="field mt-3"><label>Quotation terms</label><textarea name="quotation_terms" className="input" defaultValue={String(s.quotation_terms ?? "")} /></div>
      </section>

      <section className="card">
        <div className="eyebrow">Locations</div><div className="mt-3 flex flex-wrap gap-2">{((s.locations ?? []) as { name: string; type: string }[]).map((l) => <span key={l.name} className="badge grey"><i />{l.name} · {l.type}</span>)}</div>
      </section>

      <section className="card">
        <div className="eyebrow">Bank details</div><div className="adminGrid mt-3">
          {field("bank_name", "Bank name", s.bank_name)}{field("bank_account", "Account number", s.bank_account)}
          {field("bank_ifsc", "IFSC", s.bank_ifsc)}{field("bank_branch", "Branch", s.bank_branch)}{field("upi_id", "UPI ID", s.upi_id)}
        </div>
      </section>

      <section className="card">
        <div className="eyebrow">RTO details</div><div className="adminGrid mt-3">
          {field("rto_office", "RTO office", s.rto_office)}{field("rto_code", "RTO code", s.rto_code)}
          <div className="field"><label>RTO address</label><input name="rto_address" defaultValue={String(s.rto_address ?? "")} className="input" /></div>
        </div>
      </section>

      <section className="card">
        <div className="eyebrow">Finance partners</div><div className="mt-3 flex flex-wrap gap-2">{((s.finance_details ?? []) as { name: string }[]).map((f) => <span key={f.name} className="badge red"><i />{f.name}</span>)}</div>
      </section>

      <section className="card"><button className="btn primary">Save company profile</button></section>
    </form>
  );
}
