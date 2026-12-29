import Link from "next/link";
import { addSlaLevel, getSlaPolicy, removeSlaLevel, saveSlaPolicy } from "@/app/actions/admin-extra";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const BEHAVIOURS: { key: string; label: string }[] = [
  { key: "mark_overdue", label: "Mark task overdue" },
  { key: "allow_reassign", label: "Allow reassignment" },
  { key: "block_next_stage", label: "Block next stage" },
  { key: "notify_on_assignment", label: "Notify on assignment" },
  { key: "include_exceptions", label: "Include in exceptions report" },
  { key: "auto_close", label: "Auto-close breached task" },
];

const NOTIFY_ROLES = ["Assigned owner", "Manager", "CEO / Admin", "Sales", "Accounts"];

export default async function AdminSLAPage() {
  const supabase = createAdminClient();
  const [levels, stages, policy] = await Promise.all([
    supabase.from("sla_levels").select("id,label,trigger_value,trigger_unit,notify_role,message").order("id"),
    supabase.from("workflow_stages").select("n,label,sla_hours,return_allowed").order("n"),
    getSlaPolicy(),
  ]);

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">SLA policy</h1>
        <p className="mb-0 mt-1 text-xs text-muted">All thresholds, breach values and escalation levels are managed here by the Admin</p>
      </div>

      <section className="card">
        <details>
          <summary className="btn sm">+ Add level</summary>
          <form action={addSlaLevel} className="mt-3 rounded-lg border border-line p-3">
            <div className="adminGrid">
              <div className="field"><label>Level label</label><input name="label" className="input" placeholder="Critical" required /></div>
              <div className="field"><label>Trigger value</label><input name="trigger_value" type="number" min={0} defaultValue={150} className="input" /></div>
              <div className="field"><label>Trigger unit</label><select name="trigger_unit" className="input"><option value="percent">% of SLA elapsed</option><option value="hours_after_breach">Hours after breach</option></select></div>
              <div className="field"><label>Notify</label><select name="notify_role" className="input">{NOTIFY_ROLES.map((role) => <option key={role}>{role}</option>)}</select></div>
            </div>
            <div className="field mt-3"><label>Message</label><input name="message" className="input" placeholder="SLA critically overdue" /></div>
            <div className="mt-3"><button className="btn primary sm" type="submit">Add level</button></div>
          </form>
        </details>
      </section>

      <form action={saveSlaPolicy} className="adminStack">
        <section className="card">
          <div className="eyebrow">Measurement</div>
          <h2 className="mb-3 mt-1 text-base font-bold text-heading">How the SLA clock works</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="field"><label>Clock starts when</label><select name="clock_start" className="input" defaultValue={policy.clockStart}><option>Task is assigned</option><option>Stage is entered</option></select></div>
            <div className="field"><label>Clock pauses</label><select name="clock_pauses" className="input" defaultValue={policy.clockPauses}><option>Outside office hours</option><option>Never</option></select></div>
            <div className="field"><label>Office hours</label><input name="office_hours" className="input" defaultValue={policy.officeHours} /></div>
          </div>
        </section>

        <section className="card">
          <h2 className="m-0 mb-3 text-base font-bold text-heading">Escalation levels</h2>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Level</th><th>Trigger value (editable)</th><th>Notify</th><th>Message</th><th></th></tr></thead>
              <tbody>
                {(levels.data ?? []).map((level) => (
                  <tr key={level.id} className="row-done">
                    <td><b>{level.id} · {level.label}</b></td>
                    <td>
                      <input type="number" min={0} name={`trigger_${level.id}`} defaultValue={Number(level.trigger_value)} className="slaInput" />
                      {" "}{level.trigger_unit === "percent" ? "% of SLA elapsed" : "hours after breach"}
                    </td>
                    <td>
                      <select name={`notify_${level.id}`} className="slaInput !w-[130px]" defaultValue={String(level.notify_role)}>
                        {[...new Set([String(level.notify_role), ...NOTIFY_ROLES])].map((role) => <option key={role}>{role}</option>)}
                      </select>
                    </td>
                    <td><input name={`message_${level.id}`} defaultValue={String(level.message)} className="slaInput !w-[180px]" /></td>
                    <td>
                      <button type="submit" formAction={removeSlaLevel} name="remove_level" value={level.id} className="btn ghost sm">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 text-[11px] text-muted">Every number above is editable. Notifications are in-app only. These settings are versioned with the workflow.</div>
        </section>

        <section className="card">
          <div className="eyebrow">Breach behaviour</div>
          <h2 className="mb-3 mt-1 text-base font-bold text-heading">What happens when a level triggers</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {BEHAVIOURS.map((item) => (
              <div key={item.key} className="flex items-center gap-2">
                <input type="checkbox" name={`behaviour_${item.key}`} defaultChecked={Boolean(policy.behaviours[item.key])} />
                <span className="text-xs font-semibold text-heading">{item.label}</span>
              </div>
            ))}
          </div>
          <div className="amberbox mt-4">Escalation creates visibility and accountability. It never silently skips a stage — the configured checks and gates still must pass before the next task is created.</div>
        </section>

        <section className="card">
          <div className="mb-3 flex flex-wrap justify-between gap-3">
            <div>
              <div className="eyebrow">Per-stage durations</div>
              <div className="font-bold text-heading">SLA hours for each workflow stage</div>
            </div>
            <Link href="/admin/workflow" className="btn sm">Edit stage owners in Workflow builder →</Link>
          </div>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Stage</th><th>SLA (hours)</th><th>Return allowed</th></tr></thead>
              <tbody>
                {(stages.data ?? []).map((stage) => (
                  <tr key={stage.n} className="row-done">
                    <td><b>{stage.n} · {stage.label}</b></td>
                    <td><input type="number" min={0} name={`stage_sla_${stage.n}`} defaultValue={Number(stage.sla_hours)} className="slaInput" /></td>
                    <td><input type="checkbox" name={`stage_return_${stage.n}`} defaultChecked={Boolean(stage.return_allowed)} aria-label={`Return allowed at ${stage.label}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="flex flex-wrap gap-3">
            <button className="btn primary" type="submit">Save SLA policy</button>
            <Link href="/admin/workflow" className="btn ghost">Back to workflow</Link>
          </div>
        </section>
      </form>
    </div>
  );
}
