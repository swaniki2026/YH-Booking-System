import { Toggle } from "@/components/admin/toggle";
import { savePrivacyOverrides } from "@/app/actions/admin-extra";
import { createAdminClient } from "@/lib/supabase/admin";
import { GROUPS } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPrivacyPage() {
  const supabase = createAdminClient();
  const [{ data: setting }, { data: overrides }] = await Promise.all([
    supabase.from("app_settings").select("contacts_masked").eq("id", 1).maybeSingle(),
    supabase.from("contact_overrides").select("scope_name,value").eq("scope_type", "group"),
  ]);
  const masked = Boolean(setting?.contacts_masked ?? true);
  const saved = new Map((overrides ?? []).map((row) => [String(row.scope_name), String(row.value)]));

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">Admin · contact privacy</h1>
        <p className="mb-0 mt-1 text-xs text-muted">Mask client phone numbers and email addresses across the app</p>
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="eyebrow">Global setting</div>
            <h2 className="mt-1 text-base font-bold text-heading">Mask client contact details</h2>
            <div className="mt-1 text-[11px] text-muted">Applies everywhere unless a user or group override is set. The switch saves immediately.</div>
          </div>
          <Toggle on={masked} table="app_settings" id={1} field="contacts_masked" label="Mask contacts globally" />
        </div>
        <div className="amberbox mt-3">Only Owner, Admin and CEO can change masking settings.</div>
      </section>

      <form action={savePrivacyOverrides} className="adminStack">
        <section className="card">
          <h2 className="text-base font-bold text-heading">Group overrides</h2>
          <div className="tablewrap mt-3">
            <table>
              <thead><tr><th>Group</th><th>Override</th><th>Effect</th></tr></thead>
              <tbody>
                {GROUPS.map((group) => {
                  const value = saved.get(group);
                  return (
                    <tr key={group} className="row-done">
                      <td><b>{group}</b></td>
                      <td>
                        <select name={`override_${group}`} className="slaInput !w-[150px]" defaultValue={value ?? "inherit"}>
                          <option value="inherit">Inherit</option>
                          <option value="mask">Always mask</option>
                          <option value="unmask">Always unmask</option>
                        </select>
                      </td>
                      <td className="text-[11px] text-muted">{value ?? "Follows global + role"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <button className="btn primary" type="submit">Save privacy overrides</button>
          <div className="mt-2 text-[11px] text-muted">Inherit removes the stored override; Always mask / Always unmask writes a group row in contact_overrides.</div>
        </section>
      </form>

      <section className="card">
        <div className="text-xs text-muted">Owner, Admin and CEO always see full contact details. Users and groups can be given explicit overrides.</div>
      </section>
    </div>
  );
}
