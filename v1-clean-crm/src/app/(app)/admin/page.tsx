import Link from "next/link";

const cards = [
  { href: "/admin/users", code: "U", title: "Users & groups", desc: "Staff logins, group membership, branch scope" },
  { href: "/admin/roles", code: "P", title: "Roles & permissions", desc: "What each role can view, create, edit and approve" },
  { href: "/admin/branches", code: "B", title: "Branches & business lines", desc: "Locations and RedWing / BigWing support" },
  { href: "/admin/masters", code: "M", title: "Masters & catalogue", desc: "Models, colours, accessories, financiers" },
  { href: "/admin/workflow", code: "W", title: "Workflow builder", desc: "Stages, transitions, gates, versioning" },
  { href: "/admin/sla", code: "T", title: "SLA & breach policy", desc: "Editable thresholds, breach values, escalation chain" },
  { href: "/admin/documents", code: "D", title: "Document rules", desc: "Formats, size limits, compression, exceptions" },
  { href: "/admin/settings", code: "S", title: "Settings", desc: "Company profile, branding, bank details, defaults" },
  { href: "/admin/notifications", code: "N", title: "Notifications", desc: "Event rules, recipients, quiet hours" },
  { href: "/admin/privacy", code: "C", title: "Contact privacy", desc: "Mask phone numbers and email addresses" },
  { href: "/admin/audit", code: "A", title: "Audit log", desc: "Searchable history of material actions" },
];

export default function AdminPage() {
  return (
    <div className="space-y-3">
      <div><h1 className="m-0 text-xl font-bold text-heading">Admin</h1><p className="mb-0 mt-1 text-xs text-muted">Configure the app for your dealership · only Owner, Admin and CEO can change settings</p></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="card flex flex-col gap-2">
            <span className="grid h-[38px] w-[38px] place-items-center rounded-lg bg-brand-soft text-sm font-bold text-brand">{c.code}</span>
            <b className="text-[13px] text-heading">{c.title}</b>
            <small className="text-[11px] text-muted">{c.desc}</small>
          </Link>
        ))}
      </div>
    </div>
  );
}
