import { Toggle } from "@/components/admin/toggle";
import { createUser, resetUserPassword, updateUser } from "@/app/actions/admin-extra";
import { createAdminClient } from "@/lib/supabase/admin";
import { BRANCHES, GROUPS } from "@/lib/types";

export const dynamic = "force-dynamic";

const ROLES = ["Owner", "Admin", "CEO", "Sales Executive", "Manager", "Accounts", "Back Office", "Data Entry", "PDI", "RTO", "Invoice Dept", "Store Keeper"];

function ChoiceGrid({ name, options, selected }: { name: string; options: readonly string[]; selected: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <label key={option} className="badge grey cursor-pointer">
          <input type="checkbox" name={name} value={option} defaultChecked={selected.includes(option)} />
          {option}
        </label>
      ))}
    </div>
  );
}

export default async function AdminUsersPage() {
  const supabase = createAdminClient();
  const [profiles, branches] = await Promise.all([
    supabase.from("profiles").select("id,mobile,name,role,groups,branch_ids,active,contact_override").order("name"),
    supabase.from("branches").select("name").order("name"),
  ]);
  const rows = profiles.data ?? [];
  const locations = (branches.data ?? []).map((b) => String(b.name));
  const branchOptions = locations.length > 0 ? locations : BRANCHES;

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">Users &amp; groups</h1>
        <p className="mb-0 mt-1 text-xs text-muted">{rows.length} staff accounts · multi-group membership · branch scope</p>
      </div>

      <section className="card">
        <div className="mb-3 flex flex-wrap justify-between gap-2">
          <h2 className="m-0 text-base font-bold text-heading">Staff accounts</h2>
          <details>
            <summary className="btn primary sm">+ Add user</summary>
            <form action={createUser} className="mt-3 rounded-lg border border-line p-3">
              <div className="adminGrid">
                <div className="field"><label>Name</label><input name="name" className="input" required /></div>
                <div className="field"><label>Mobile (10 digits · login ID)</label><input name="mobile" className="input" inputMode="numeric" pattern="\d{10}" maxLength={10} required /></div>
                <div className="field"><label>Role</label><select name="role" className="input" defaultValue="Sales Executive">{ROLES.map((role) => <option key={role}>{role}</option>)}</select></div>
                <div className="field"><label>Contact visibility</label><select name="contact_override" className="input" defaultValue="inherit"><option value="inherit">Inherit</option><option value="mask">Always mask</option><option value="unmask">Always unmask</option></select></div>
              </div>
              <div className="field mt-3"><label>Groups</label><ChoiceGrid name="groups" options={GROUPS} selected={[]} /></div>
              <div className="field mt-3"><label>Branches</label><ChoiceGrid name="branch_ids" options={branchOptions} selected={[]} /></div>
              <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-heading"><input type="checkbox" name="active" defaultChecked /> Active account</label>
              <p className="mt-2 text-[11px] text-muted">The login is created with the mobile number as both email and initial password. The user is asked to change it at first sign-in.</p>
              <div className="mt-3"><button className="btn primary sm" type="submit">Create user</button></div>
            </form>
          </details>
        </div>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Name</th><th>Mobile (login)</th><th>Role</th><th>Groups</th><th>Branches</th><th>Active</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.id} className="row-done">
                  <td><b>{user.name}</b></td>
                  <td>{user.mobile}</td>
                  <td>{user.role}</td>
                  <td>{(user.groups as string[] | null)?.join(", ") || "—"}</td>
                  <td>{(user.branch_ids as string[] | null)?.join(", ") || "All"}</td>
                  <td><Toggle on={Boolean(user.active)} table="profiles" id={String(user.id)} field="active" label={`${user.active ? "Deactivate" : "Activate"} ${user.name}`} /></td>
                  <td>
                    <div className="flex flex-wrap justify-center gap-1">
                      <details>
                        <summary className="btn sm">Edit</summary>
                        <form action={updateUser} className="mt-3 rounded-lg border border-line p-3 text-left">
                          <input type="hidden" name="id" value={String(user.id)} />
                          <div className="adminGrid">
                            <div className="field"><label>Name</label><input name="name" className="input" defaultValue={String(user.name)} required /></div>
                            <div className="field"><label>Role</label><select name="role" className="input" defaultValue={String(user.role)}>{ROLES.map((role) => <option key={role}>{role}</option>)}</select></div>
                          </div>
                          <div className="field mt-3"><label>Groups</label><ChoiceGrid name="groups" options={GROUPS} selected={(user.groups as string[] | null) ?? []} /></div>
                          <div className="field mt-3"><label>Branches</label><ChoiceGrid name="branch_ids" options={branchOptions} selected={(user.branch_ids as string[] | null) ?? []} /></div>
                          <div className="adminGrid mt-3">
                            <div className="field"><label>Contact visibility</label><select name="contact_override" className="input" defaultValue={String(user.contact_override ?? "inherit")}><option value="inherit">Inherit</option><option value="mask">Always mask</option><option value="unmask">Always unmask</option></select></div>
                            <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-heading"><input type="checkbox" name="active" defaultChecked={Boolean(user.active)} /> Active account</label>
                          </div>
                          <div className="mt-3"><button className="btn primary sm" type="submit">Save user</button></div>
                        </form>
                      </details>
                      <form action={resetUserPassword}>
                        <input type="hidden" name="id" value={String(user.id)} />
                        <button className="btn ghost sm" type="submit">Reset password</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? <tr><td colSpan={7} className="py-6 text-xs text-muted">No profiles yet. Add a user to populate this table.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="text-base font-bold text-heading">Locations</h2>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {branchOptions.map((branch) => <span key={branch} className="badge grey"><i />{branch}</span>)}
        </div>
      </section>
    </div>
  );
}
