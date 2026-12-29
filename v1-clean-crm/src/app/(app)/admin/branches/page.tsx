import { Toggle } from "@/components/admin/toggle";
import { addBranch } from "@/app/actions/admin-extra";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function AdminBranchesPage() {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("branches")
    .select("name,supports_redwing,supports_bigwing,active")
    .order("name");
  const rows = data ?? [];

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">Branches &amp; business lines</h1>
        <p className="mb-0 mt-1 text-xs text-muted">{rows.length} locations · RedWing and BigWing support is editable per location</p>
      </div>

      <section className="card">
        <div className="mb-3 flex justify-between">
          <h2 className="m-0 text-base font-bold text-heading">Locations</h2>
          <details>
            <summary className="btn primary sm">+ Add location</summary>
            <form action={addBranch} className="mt-3 rounded-lg border border-line p-3">
              <div className="adminGrid">
                <div className="field"><label>Location name</label><input name="name" className="input" required /></div>
                <div className="field"><label>Booking prefix</label><input className="input" value="YH-BK" readOnly /></div>
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-4 text-xs font-semibold text-heading">
                <label className="flex items-center gap-2"><input type="checkbox" name="supports_redwing" defaultChecked /> Supports RedWing</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="supports_bigwing" defaultChecked /> Supports BigWing</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked /> Active</label>
              </div>
              <div className="mt-3"><button className="btn primary sm" type="submit">Add location</button></div>
            </form>
          </details>
        </div>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Location</th><th>RedWing</th><th>BigWing</th><th>Booking prefix</th><th>Active</th></tr></thead>
            <tbody>
              {rows.map((branch) => (
                <tr key={String(branch.name)} className="row-done">
                  <td><b>{String(branch.name)}</b></td>
                  <td><Toggle on={Boolean(branch.supports_redwing)} table="branches" id={String(branch.name)} field="supports_redwing" label={`RedWing at ${branch.name}`} /></td>
                  <td><Toggle on={Boolean(branch.supports_bigwing)} table="branches" id={String(branch.name)} field="supports_bigwing" label={`BigWing at ${branch.name}`} /></td>
                  <td>YH-BK</td>
                  <td><Toggle on={Boolean(branch.active)} table="branches" id={String(branch.name)} field="active" label={`${branch.name} active`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="text-xs text-muted">Booking number format: <b className="text-heading">YH-BK-YYMM-NNNN</b> · calendar year and month · running sequence continues through the year.</div>
      </section>
    </div>
  );
}
