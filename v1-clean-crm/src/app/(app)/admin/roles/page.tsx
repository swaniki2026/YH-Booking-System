import Link from "next/link";
import { saveGroupPermissions } from "@/app/actions/admin-extra";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import { GROUPS } from "@/lib/types";

export const dynamic = "force-dynamic";

const EXTRA_GROUPS = ["Sales Manager / GM", "Invoice Dept", "Billing", "Store Keeper", "RTO"];

const MODULES: { name: string; cells: [string, string | null][] }[] = [
  { name: "Bookings", cells: [["View", "booking.view"], ["Create", "booking.create"], ["Edit", "booking.edit"], ["Approve", "manager.approve"]] },
  { name: "Receipt verification", cells: [["View", "booking.view"], ["Create", "accounts.verify"], ["Edit", "accounts.verify"], ["Approve", "accounts.clear"]] },
  { name: "Accounts clearance", cells: [["View", "booking.view"], ["Create", "accounts.clear"], ["Edit", "accounts.confirm_paid"], ["Approve", "accounts.confirm_paid"]] },
  { name: "Data Entry documents", cells: [["View", "booking.view"], ["Create", "data_entry.upload"], ["Edit", "invoice.ok"], ["Approve", "tax_receipt.upload"]] },
  { name: "RTO & tax", cells: [["View", "booking.view"], ["Create", "rto.record"], ["Edit", "tax.record"], ["Approve", "hsrp.receive"]] },
  { name: "PDI & HSRP", cells: [["View", "booking.view"], ["Create", "pdi.confirm"], ["Edit", "hsrp.receive"], ["Approve", "pdi.confirm"]] },
  { name: "Reports", cells: [["View", "reports.view"], ["Create", null], ["Edit", null], ["Approve", null]] },
  { name: "Admin & workflow", cells: [["View", "admin.manage"], ["Create", "admin.manage"], ["Edit", "admin.manage"], ["Approve", "admin.manage"]] },
];

export default async function AdminRolesPage({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const { group } = await searchParams;
  const supabase = createAdminClient();
  const { data: all } = await supabase.from("group_permissions").select("group_name,permission");
  const groups = [...new Set([...GROUPS, ...EXTRA_GROUPS, ...(all ?? []).map((row) => String(row.group_name))])];
  const activeGroup = group && groups.includes(group) ? group : groups[0];
  const granted = new Set((all ?? []).filter((row) => row.group_name === activeGroup).map((row) => String(row.permission)));

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">Roles &amp; permissions</h1>
        <p className="mb-0 mt-1 text-xs text-muted">Pick a group, tick what it can do, then save · Owner, Admin and CEO always have every permission</p>
      </div>

      <section className="card">
        <div className="eyebrow">Group</div>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {groups.map((name) => {
            const count = (all ?? []).filter((row) => row.group_name === name).length;
            return (
              <Link key={name} href={`/admin/roles?group=${encodeURIComponent(name)}`} className={cn("btn sm", name === activeGroup ? "primary" : "ghost")}>
                {name} <span className="opacity-70">{count}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <form action={saveGroupPermissions} className="adminStack">
        <input type="hidden" name="group" value={activeGroup} />
        <section className="card">
          <div className="mb-3 flex flex-wrap justify-between gap-2">
            <h2 className="m-0 text-base font-bold text-heading">Permission matrix · {activeGroup}</h2>
            <span className="text-[11px] text-muted">{granted.size} permissions granted</span>
          </div>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Module</th><th>View</th><th>Create</th><th>Edit</th><th>Approve</th></tr></thead>
              <tbody>
                {MODULES.map((module) => (
                  <tr key={module.name}>
                    <td><b>{module.name}</b></td>
                    {module.cells.map(([action, permission], index) => (
                      <td key={`${action}-${index}`}>
                        {permission ? (
                          <input type="checkbox" name="permission" value={permission} defaultChecked={granted.has(permission)} aria-label={`${module.name} ${action}`} />
                        ) : <span className="text-muted">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <button className="btn primary" type="submit">Save permissions</button>
          <div className="mt-2 text-[11px] text-muted">Saving replaces this group&apos;s permission rows in group_permissions and writes an audit entry.</div>
        </section>
      </form>
    </div>
  );
}
