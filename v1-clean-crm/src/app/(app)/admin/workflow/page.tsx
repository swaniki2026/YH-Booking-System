import Link from "next/link";
import { getWorkflowVersion, publishWorkflow, saveSlaThresholds, saveWorkflowStages } from "@/app/actions/admin-extra";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const OWNERS = ["Sales", "Back Office", "Accounts", "Data Entry", "Invoice Dept", "PDI", "Store Keeper", "RTO", "Billing", "Management", "System"];

export default async function AdminWorkflowPage() {
  const supabase = createAdminClient();
  const [stages, levels, version] = await Promise.all([
    supabase.from("workflow_stages").select("n,label,owner_group,sla_hours,return_allowed").order("n"),
    supabase.from("sla_levels").select("id,label,trigger_value").order("id"),
    getWorkflowVersion(),
  ]);
  const rows = stages.data ?? [];

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">Workflow builder</h1>
        <p className="mb-0 mt-1 text-xs text-muted">Stages, automatic handoffs, gates, owners and SLAs · changes are versioned and audited</p>
      </div>

      <section className="card">
        <div className="flex flex-wrap justify-between gap-3">
          <div>
            <div className="eyebrow">Active version</div>
            <div className="font-bold text-heading">v{version.version} · published {version.published_at} by {version.published_by}</div>
          </div>
          <form action={publishWorkflow}>
            <button className="btn sm" type="submit">Publish new version</button>
          </form>
        </div>
        <div className="mt-2 text-[11px] text-muted">Existing bookings stay pinned to the version they started with.</div>
      </section>

      <section className="card">
        <h2 className="text-base font-bold text-heading">Handoff map · automatic assignment</h2>
        <hr className="my-3 border-line-soft" />
        <div className="stepper">
          {rows.map((stage) => <div key={stage.n} className="step"><span className="dot">{stage.n}</span><span className="st-label">{stage.label}</span></div>)}
        </div>
        <div className="mt-3 text-[11px] text-muted">Completing a stage validates checks, creates the next task, assigns it to the configured owner group and notifies them.</div>
      </section>

      <form action={saveWorkflowStages} className="adminStack">
        <section className="card">
          <div className="mb-3 flex flex-wrap justify-between gap-3">
            <h2 className="m-0 text-base font-bold text-heading">Stages · SLA is editable</h2>
            <button className="btn primary sm" type="submit">Save workflow</button>
          </div>
          <div className="tablewrap">
            <table>
              <thead><tr><th>#</th><th>Stage</th><th>Owner group</th><th>Return allowed</th><th>SLA (hours)</th></tr></thead>
              <tbody>
                {rows.map((stage) => (
                  <tr key={stage.n} className="row-done">
                    <td>{stage.n}</td>
                    <td><b>{stage.label}</b></td>
                    <td>
                      <select name={`owner_${stage.n}`} className="slaInput !w-[150px]" defaultValue={String(stage.owner_group)}>
                        {[...new Set([String(stage.owner_group), ...OWNERS])].map((owner) => <option key={owner}>{owner}</option>)}
                      </select>
                    </td>
                    <td><input type="checkbox" name={`return_${stage.n}`} defaultChecked={Boolean(stage.return_allowed)} aria-label={`Return allowed at ${stage.label}`} /></td>
                    <td><input type="number" min={0} name={`sla_${stage.n}`} defaultValue={Number(stage.sla_hours)} className="slaInput" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </form>

      <form action={saveSlaThresholds} className="adminStack">
        <section className="card">
          <div className="eyebrow">SLA &amp; escalation thresholds</div>
          <div className="font-bold text-heading">Admin-defined · edit the values below</div>
          <hr className="my-3 border-line-soft" />
          <div className="grid gap-3 md:grid-cols-3">
            {(levels.data ?? []).slice(0, 3).map((level) => (
              <div key={level.id}>
                <div className="eyebrow">{level.label}</div>
                <div className="mt-1 flex items-center gap-2">
                  <input type="number" min={0} name={`threshold_${level.id}`} defaultValue={Number(level.trigger_value)} className="slaInput" />
                  <span className="text-xs font-bold text-heading">% of SLA elapsed</span>
                </div>
                <div className="mt-2 text-[11px] text-muted">{level.id === 1 ? "Assigned owner" : level.id === 2 ? "Manager" : "CEO / Admin"}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3">
            <button className="btn primary sm" type="submit">Save thresholds</button>
            <Link href="/admin/sla" className="btn sm">Full SLA policy →</Link>
          </div>
        </section>
      </form>

      <section className="card">
        <div className="text-xs text-muted">Server-enforced gates: full payment before RTO, Data Entry before RTO, tax receipt before PDI, PDI before HSRP. Transitions cannot be bypassed by a UI action or direct API call.</div>
      </section>
    </div>
  );
}
