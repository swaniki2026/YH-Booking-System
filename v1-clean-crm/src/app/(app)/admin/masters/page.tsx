import { Toggle } from "@/components/admin/toggle";
import { addMasterItem, updateMasterItem } from "@/app/actions/admin-extra";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/money";

export const dynamic = "force-dynamic";

type MasterRow = { id: string; name: string; active: boolean; model_group?: string | null; default_price_paise?: number };

function AddForm({ table, label, withGroup = false, withPrice = false }: { table: string; label: string; withGroup?: boolean; withPrice?: boolean }) {
  return (
    <details>
      <summary className="btn primary sm">+ Add {label}</summary>
      <form action={addMasterItem} className="mt-3 rounded-lg border border-line p-3">
        <input type="hidden" name="table" value={table} />
        <div className={withGroup || withPrice ? "adminGrid" : "field"}>
          <div className="field"><label>Name</label><input name="name" className="input" required /></div>
          {withGroup ? <div className="field"><label>Model group</label><input name="model_group" className="input" placeholder="Scooter, Commuter…" /></div> : null}
          {withPrice ? <div className="field"><label>Default price (₹)</label><input name="price" className="input" inputMode="decimal" defaultValue="0" /></div> : null}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className="btn primary sm" type="submit">Save</button>
          <label className="flex items-center gap-2 text-xs font-semibold text-heading"><input type="checkbox" name="active" defaultChecked /> Active</label>
        </div>
      </form>
    </details>
  );
}

function EditForm({ table, row, withGroup = false, withPrice = false }: { table: string; row: MasterRow; withGroup?: boolean; withPrice?: boolean }) {
  return (
    <details>
      <summary className="btn sm">Edit</summary>
      <form action={updateMasterItem} className="mt-3 rounded-lg border border-line p-3 text-left">
        <input type="hidden" name="table" value={table} />
        <input type="hidden" name="id" value={row.id} />
        <div className={withGroup || withPrice ? "adminGrid" : "field"}>
          <div className="field"><label>Name</label><input name="name" className="input" defaultValue={row.name} required /></div>
          {withGroup ? <div className="field"><label>Model group</label><input name="model_group" className="input" defaultValue={row.model_group ?? ""} /></div> : null}
          {withPrice ? <div className="field"><label>Default price (₹)</label><input name="price" className="input" inputMode="decimal" defaultValue={formatINR(Number(row.default_price_paise ?? 0))} /></div> : null}
        </div>
        <div className="mt-3"><button className="btn primary sm" type="submit">Save changes</button></div>
      </form>
    </details>
  );
}

function SimpleList({ title, table, label, rows }: { title: string; table: string; label: string; rows: MasterRow[] }) {
  return (
    <div className="card">
      <div className="mb-3 flex justify-between gap-2">
        <h2 className="m-0 text-base font-bold text-heading">{title}</h2>
        <AddForm table={table} label={label} />
      </div>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft py-2 text-xs last:border-0">
            <b>{row.name}</b>
            <div className="flex items-center gap-2">
              <EditForm table={table} row={row} />
              <Toggle on={row.active} table={table} id={row.name} field="active" label={`${row.active ? "Disable" : "Enable"} ${row.name}`} />
            </div>
          </div>
        ))}
        {rows.length === 0 ? <p className="py-4 text-xs text-muted">No entries yet.</p> : null}
      </div>
    </div>
  );
}

export default async function AdminMastersPage() {
  const supabase = createAdminClient();
  const [models, colours, accessories, financiers, optional] = await Promise.all([
    supabase.from("vehicle_models").select("id,name,model_group,active").order("name"),
    supabase.from("colours").select("id,name,active").order("name"),
    supabase.from("accessories").select("id,name,active").order("name"),
    supabase.from("financiers").select("id,name,active").order("name"),
    supabase.from("optional_accessory_master").select("id,name,default_price_paise,active").order("name"),
  ]);

  const modelRows = (models.data ?? []) as MasterRow[];
  const optionalRows = (optional.data ?? []) as MasterRow[];

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">Masters &amp; catalogue</h1>
        <p className="mb-0 mt-1 text-xs text-muted">Lists behind every dropdown · switch entries off with Active instead of deleting</p>
      </div>

      <section className="card">
        <div className="mb-3 flex flex-wrap justify-between gap-2">
          <h2 className="m-0 text-base font-bold text-heading">Vehicle models</h2>
          <AddForm table="vehicle_models" label="model" withGroup />
        </div>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Code</th><th>Model</th><th>Group</th><th>Active</th><th>Actions</th></tr></thead>
            <tbody>
              {modelRows.map((model) => (
                <tr key={model.id} className="row-done">
                  <td>{model.name.toUpperCase().slice(0, 8)}</td>
                  <td><b>{model.name}</b></td>
                  <td>{model.model_group ?? "—"}</td>
                  <td><Toggle on={model.active} table="vehicle_models" id={model.name} field="active" label={`${model.active ? "Disable" : "Enable"} ${model.name}`} /></td>
                  <td><EditForm table="vehicle_models" row={model} withGroup /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-3">
        <SimpleList title="Colours" table="colours" label="colour" rows={(colours.data ?? []) as MasterRow[]} />
        <SimpleList title="Accessories" table="accessories" label="accessory" rows={(accessories.data ?? []) as MasterRow[]} />
        <SimpleList title="Financiers" table="financiers" label="financier" rows={(financiers.data ?? []) as MasterRow[]} />
      </section>

      <section className="card">
        <div className="mb-3 flex flex-wrap justify-between gap-2">
          <h2 className="m-0 text-base font-bold text-heading">Optional accessory master</h2>
          <AddForm table="optional_accessory_master" label="accessory" withPrice />
        </div>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Accessory</th><th>Default price</th><th>Active</th><th>Actions</th></tr></thead>
            <tbody>
              {optionalRows.map((row) => (
                <tr key={row.id} className="row-done">
                  <td><b>{row.name}</b></td>
                  <td>₹{formatINR(Number(row.default_price_paise ?? 0))}</td>
                  <td><Toggle on={row.active} table="optional_accessory_master" id={row.name} field="active" label={`${row.active ? "Disable" : "Enable"} ${row.name}`} /></td>
                  <td><EditForm table="optional_accessory_master" row={row} withPrice /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="text-xs text-muted">Financiers are used for the FIN WISE report grouping. Each financier can override model-wise EMI defaults. Prices above are stored in paise.</div>
      </section>
    </div>
  );
}
