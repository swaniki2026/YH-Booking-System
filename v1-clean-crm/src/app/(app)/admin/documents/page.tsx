import { DocumentRulesTable } from "@/components/admin/document-rules-table";
import { createClient } from "@/lib/supabase/server";

export default async function AdminDocumentsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("document_rules").select("category,size_limit_kb,allowed_formats,compress,mandatory").order("category");
  const rules = data ?? [];
  return (
    <div className="space-y-3">
      <div><h1 className="m-0 text-xl font-bold text-heading">Document rules</h1><p className="mb-0 mt-1 text-xs text-muted">Per-document 200 KB / 250 KB size limit, compression and exception handling</p></div>
      <section className="card"><DocumentRulesTable rules={rules.map((r) => ({ category: String(r.category), size_limit_kb: Number(r.size_limit_kb), allowed_formats: String(r.allowed_formats), compress: Boolean(r.compress), mandatory: Boolean(r.mandatory) }))} /></section>
      <section className="card"><div className="eyebrow">Oversized file exception</div><div className="mt-2 text-sm font-bold text-heading">Any authorised user may accept with a mandatory reason</div><div className="mt-1 text-[11px] text-muted">Compression stops at a legibility floor; the best readable version is retained and the exception is audited.</div></section>
      <section className="card"><div className="eyebrow">Planned · later phase</div><div className="mt-1 font-bold text-heading">Automatic document edge detection</div><div className="mt-1 text-[11px] text-muted">Deferred. Current release: Camera / Gallery / Files upload only.</div></section>
      <section className="card"><div className="eyebrow">Parked · post-Phase 5 enrichment</div><div className="mt-1 font-bold text-heading">OCR (optical character recognition)</div><div className="mt-1 text-[11px] text-muted">Out of scope for Phases 1–5 by client decision. To be revisited after Phase 5.</div></section>
    </div>
  );
}
