export const BRANCHES = [
  "Hadapsar RedWing",
  "Service RedWing",
  "Service BigWing",
  "Izeil office",
  "BigWing Sales",
  "Phursungi",
  "Wadki ESD Godown",
] as const;

export const GROUPS = [
  "Sales",
  "Back Office",
  "Accounts",
  "Data Entry",
  "PDI",
  "Management",
  "Admin",
] as const;

export const BUSINESS_LINES = ["RedWing", "BigWing"] as const;

export const PRIVILEGED_ROLES = ["Owner", "Admin", "CEO"] as const;

export const COMPONENTS = [
  { key: "ex_showroom", label: "Ex-showroom price", short: "Ex-showroom" },
  { key: "insurance", label: "Insurance amount", short: "Insurance" },
  { key: "standard", label: "Standard accessories", short: "Standard" },
  { key: "optional", label: "Optional accessories", short: "Optional" },
  { key: "rsa", label: "Roadside assistance", short: "Roadside" },
  { key: "extended_warranty", label: "Extended warranty", short: "Warranty" },
  { key: "helmets", label: "Helmets", short: "Helmets" },
  { key: "hypothecation", label: "Hypothecation charges", short: "Hypothecation" },
] as const;

export const STAGES = [
  { n: 1, label: "Create", short: "CREATE", owner: "Sales" },
  { n: 2, label: "Receipts", short: "RECEIPTS", owner: "Accounts" },
  { n: 3, label: "Accounts", short: "ACCOUNTS", owner: "Accounts" },
  { n: 4, label: "Invoice", short: "INVOICE", owner: "Invoice Dept" },
  { n: 5, label: "RTO", short: "RTO", owner: "RTO" },
  { n: 6, label: "PDI", short: "PDI", owner: "Store Keeper" },
  { n: 7, label: "HSRP", short: "HSRP", owner: "RTO" },
  { n: 8, label: "Delivery", short: "DELIVERY", owner: "Sales" },
] as const;

export type Permission =
  | "booking.view" | "booking.create" | "booking.edit"
  | "accounts.verify" | "accounts.clear" | "accounts.confirm_paid"
  | "data_entry.upload" | "rto.record" | "tax.record" | "tax_receipt.upload"
  | "pdi.confirm" | "hsrp.receive" | "reports.view" | "admin.manage";

export type ContactMaskScope = "inherit" | "mask" | "unmask";

export interface Profile {
  id: string;
  mobile: string;
  name: string;
  role: string;
  groups: string[];
  branch_ids: string[];
  active: boolean;
  must_change_password: boolean;
  contact_override: ContactMaskScope;
  email?: string | null;
  photo_path?: string | null;
  designation?: string | null;
  date_of_joining?: string | null;
}

export interface Booking {
  id: string;
  booking_number: string;
  booking_date: string;
  created_at: string;
  customer_name: string;
  customer_mobile: string;
  customer_email: string | null;
  model: string;
  colour: string;
  branch: string;
  business_line: string;
  sales_executive_id: string | null;
  financier: string | null;
  stage: number;
  status: string;
  state: "draft" | "submitted" | "cancelled";
  totals: Record<string, string | number>;
  total_due: string;
  verified: string;
  outstanding: string;
  manager_approved_at?: string | null;
  accounts_cleared_at?: string | null;
  fully_paid_at?: string | null;
  invoice_ok_rto_at?: string | null;
  invoice_ok_pdi_at?: string | null;
  hsrp_received?: boolean;
  hsrp_ordered_at?: string | null;
  delivered_at?: string | null;
  chassis_number?: string | null;
  chassis_last4?: string | null;
  finance_mode?: string;
  pan?: string | null;
  address?: string | null;
  city?: string | null;
  pincode?: string | null;
  tax_doc_number?: string | null;
  tax_receipt_path?: string | null;
  rto_done_doc_path?: string | null;
  rto_passing_number?: string | null;
  accessories_issued_at?: string | null;
  technician_name?: string | null;
  hsrp_order_number?: string | null;
}
