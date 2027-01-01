import { createAdminClient } from "@/lib/supabase/admin";
import { encryptPassword, hashPassword } from "@/lib/auth-crypto";

export const ACCESS_BUCKET = "v2-documents";
const USERS_PATH = "admin-config/v2-users.json";
const ROLES_PATH = "admin-config/v2-roles.json";

export const VISIBLE_ROLES = [
  "Owner",
  "Admin",
  "SM / GM",
  "Accounts",
  "Sales Executive",
  "Back Office",
  "PDI / HSRP Staff",
] as const;

export type AppRole = (typeof VISIBLE_ROLES)[number];

export const EXTRA_DUTIES = [
  "Doc Vault Upload",
  "SM / GM Approval",
  "Accounts OK",
  "Tax / Parivahan",
  "PDI Complete",
  "HSRP / Delivered",
  "Reveal Full Phone",
  "Edit Model Master",
] as const;

export interface StoredUserRecord {
  id: string;
  name: string;
  phone: string; // 10-digit normalized login ID
  email?: string;
  role: AppRole;
  branch: string;
  department?: string;
  extras: string[];
  active: boolean;
  isDefaultPassword: boolean;
  passwordHash: string;
  passwordEncrypted: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

export interface PublicUserRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: AppRole;
  branch: string;
  department?: string;
  extras: string[];
  active: boolean;
  isDefaultPassword: boolean;
  notes?: string;
}

export interface RolePermissionRow {
  key: string;
  label: string;
  roles: Record<AppRole, boolean>;
}

export const DEFAULT_ROLE_MATRIX: RolePermissionRow[] = [
  { key: "tab_customer", label: "Tab 1 · Customer Details (Edit)", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: false, "Sales Executive": true, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "tab_model", label: "Tab 2 · Model Details (Edit)", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: false, "Sales Executive": true, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "tab_receipts", label: "Tab 3 · Receipts (Add / Upload)", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: true, "Sales Executive": true, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "tab_vault", label: "Tab 4 · Doc Vault (Full Upload — Form 20/21/22/Index 2/KYC)", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: false, "Sales Executive": true, "Back Office": true, "PDI / HSRP Staff": false } },
  { key: "tab_pdi", label: "Tab 5 · PDI (EW/RSA/Acc Bill + PDI Complete)", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: false, "Sales Executive": false, "Back Office": false, "PDI / HSRP Staff": true } },
  { key: "tab_hsrp", label: "Tab 6 · HSRP (Tax/Regn/Disha/Plate/Delivered)", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: false, "Sales Executive": false, "Back Office": true, "PDI / HSRP Staff": true } },
  { key: "approve_smgm", label: "Approve Step 1 — Sales Approval (SM/GM)", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: false, "Sales Executive": false, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "approve_accounts", label: "Approve Step 2 — Accounts OK *", roles: { Owner: true, Admin: false, "SM / GM": false, Accounts: true, "Sales Executive": false, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "send_back", label: "Send Back to Sales Exec (with reason)", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: true, "Sales Executive": false, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "mark_tax_parivahan", label: "Mark Tax Paid & Parivahan Submitted", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: false, "Sales Executive": false, "Back Office": true, "PDI / HSRP Staff": false } },
  { key: "reveal_phone", label: "Reveal Masked Customer Phone Number", roles: { Owner: true, Admin: true, "SM / GM": true, Accounts: false, "Sales Executive": true, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "edit_masters", label: "Edit Model / Colour / Accessory Master", roles: { Owner: true, Admin: true, "SM / GM": false, Accounts: false, "Sales Executive": false, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "manage_users", label: "Manage Users, Passwords & Role Access", roles: { Owner: true, Admin: true, "SM / GM": false, Accounts: false, "Sales Executive": false, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "delete_users", label: "Delete Employees / Admins", roles: { Owner: true, Admin: false, "SM / GM": false, Accounts: false, "Sales Executive": false, "Back Office": false, "PDI / HSRP Staff": false } },
  { key: "bypass_office_hours", label: "Bypass Office Timings Restriction", roles: { Owner: true, Admin: true, "SM / GM": false, Accounts: false, "Sales Executive": false, "Back Office": false, "PDI / HSRP Staff": false } },
];

export function normalizePhone10(raw?: string | null): string {
  const digits = (raw || "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function normalizeAppRole(raw?: string | null): AppRole {
  const v = (raw || "").trim().toLowerCase();
  if (v === "owner") return "Owner";
  if (v === "admin") return "Admin";
  if (v.includes("sm") || v.includes("gm") || v === "manager") return "SM / GM";
  if (v.includes("account")) return "Accounts";
  if (v.includes("back")) return "Back Office";
  if (v.includes("pdi") || v.includes("hsrp")) return "PDI / HSRP Staff";
  return "Sales Executive";
}

export function toPublicUser(u: StoredUserRecord): PublicUserRecord {
  const { passwordHash: _h, passwordEncrypted: _e, createdAt: _c, updatedAt: _u, ...pub } = u;
  void _h; void _e; void _c; void _u;
  return pub;
}

/**
 * Password visibility rules:
 * - Super Admin (hidden): can view Owner, Admin, and Staff passwords.
 * - Owner (Sheel Gupta): can view Admin and Staff passwords (never Owner's own via list; never Super Admin).
 * - Admin: can view Staff passwords ONLY (never Owner, never other Admins).
 * - Staff: cannot view anyone's password.
 */
export function canViewerRevealPassword(
  viewerRole: string,
  viewerIsSuperAdmin: boolean,
  targetRole: AppRole
): boolean {
  if (viewerIsSuperAdmin) return true;
  if (viewerRole === "Owner") return targetRole !== "Owner";
  if (viewerRole === "Admin") return targetRole !== "Owner" && targetRole !== "Admin";
  return false;
}

export function canViewerDeleteUser(
  viewerRole: string,
  viewerIsSuperAdmin: boolean,
  targetRole: AppRole
): boolean {
  if (targetRole === "Owner") return false;
  return viewerIsSuperAdmin || viewerRole === "Owner";
}

export function makePasswordPair(plain: string): { passwordHash: string; passwordEncrypted: string } {
  return {
    passwordHash: hashPassword(plain),
    passwordEncrypted: encryptPassword(plain),
  };
}

export async function readStoredUsers(): Promise<StoredUserRecord[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  try {
    const { data, error } = await admin.storage.from(ACCESS_BUCKET).download(USERS_PATH);
    if (error || !data) return [];
    const text = await data.text();
    const parsed = JSON.parse(text) as StoredUserRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeStoredUsers(users: StoredUserRecord[]): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  try {
    const buf = Buffer.from(JSON.stringify(users, null, 2), "utf8");
    const { error } = await admin.storage.from(ACCESS_BUCKET).upload(USERS_PATH, buf, {
      contentType: "application/json",
      upsert: true,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function readRoleMatrix(): Promise<RolePermissionRow[]> {
  const admin = createAdminClient();
  if (!admin) return DEFAULT_ROLE_MATRIX;
  try {
    const { data, error } = await admin.storage.from(ACCESS_BUCKET).download(ROLES_PATH);
    if (error || !data) return DEFAULT_ROLE_MATRIX;
    const parsed = JSON.parse(await data.text()) as RolePermissionRow[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ROLE_MATRIX;
  } catch {
    return DEFAULT_ROLE_MATRIX;
  }
}

export async function writeRoleMatrix(rows: RolePermissionRow[]): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  try {
    const buf = Buffer.from(JSON.stringify(rows, null, 2), "utf8");
    const { error } = await admin.storage.from(ACCESS_BUCKET).upload(ROLES_PATH, buf, {
      contentType: "application/json",
      upsert: true,
    });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Parse a user's stored `branch` field (supports "All Branches", single branch,
 * or comma-separated multi-branch strings like "Hadapsar RW, Hadapsar BW").
 */
export function parseUserBranches(branchStr?: string | null): string[] {
  const raw = String(branchStr || "").trim();
  if (!raw || raw.toLowerCase() === "all" || raw.toLowerCase() === "all branches") {
    return ["All Branches"];
  }
  const parts = Array.from(
    new Set(
      raw
        .split(/[,;|]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
  if (parts.length === 0 || parts.some((p) => p.toLowerCase() === "all branches" || p.toLowerCase() === "all")) {
    return ["All Branches"];
  }
  return parts;
}

/**
 * Check whether a user assigned to `userBranchStr` matches the active global
 * location filter (`selectedBranches` empty = All Locations).
 */
export function userHasBranchAccess(
  userBranchStr: string | undefined | null,
  selectedBranches: string[]
): boolean {
  if (!selectedBranches || selectedBranches.length === 0) return true;
  const userBranches = parseUserBranches(userBranchStr);
  if (userBranches.includes("All Branches")) return true;
  const wanted = new Set(selectedBranches.map((b) => b.trim().toLowerCase()));
  return userBranches.some((ub) => wanted.has(ub.toLowerCase()));
}
