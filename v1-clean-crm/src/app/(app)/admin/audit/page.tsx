import { AuditTable, type AuditRow } from "@/components/admin/audit-table";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const supabase = createAdminClient();
  const [{ data }, { data: profiles }] = await Promise.all([
    supabase.from("audit_log")
      .select("action,entity_type,entity_id,metadata,created_at,actor_id")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("profiles").select("id,name"),
  ]);
  const names = new Map((profiles ?? []).map((p) => [String(p.id), String(p.name)]));
  const rows: AuditRow[] = (data ?? []).map((row) => ({
    action: String(row.action),
    entity_type: String(row.entity_type),
    entity_id: row.entity_id ? String(row.entity_id) : null,
    metadata: row.metadata,
    created_at: String(row.created_at),
    actor: names.get(String(row.actor_id)) ?? String(row.actor_id ?? "System"),
  }));

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">Audit log</h1>
        <p className="mb-0 mt-1 text-xs text-muted">Immutable history of material actions · append-only for normal users</p>
      </div>
      <AuditTable rows={rows} />
    </div>
  );
}
