import { NextRequest, NextResponse } from "next/server";
import {
  normalizePhone10,
  readStoredUsers,
  VISIBLE_ROLES,
  type AppRole,
  type StoredUserRecord,
} from "@/lib/access-control";
import { listV2Branches } from "@/lib/v2-db";

export interface RawImportRow {
  rowNumber: number; // 1-based Excel row number
  name: string;
  phone: string;
  email?: string;
  role?: string;
  branch?: string;
  department?: string;
  active?: string | boolean;
  notes?: string;
}

export interface FieldDiff {
  field: string;
  existingValue: string;
  excelValue: string;
}

export type RowStatus = "new" | "existing" | "duplicate_in_file" | "invalid";

export interface AnalyzedUserRow {
  rowNumber: number;
  status: RowStatus;
  name: string;
  phone: string;
  email?: string;
  role: AppRole;
  rawRole?: string;
  branch: string;
  rawBranch?: string;
  department?: string;
  active: boolean;
  notes?: string;
  autoNormalized: string[];
  issues: string[];
  warnings: string[];
  existingUser?: {
    id: string;
    name: string;
    phone: string;
    role: AppRole;
    branch: string;
    active: boolean;
  };
  diffs: FieldDiff[];
}

function smartNormalizeRole(raw?: string): { role: AppRole; changed: boolean; unrecognized: boolean } {
  const clean = (raw || "").trim();
  if (!clean) return { role: "Sales Executive", changed: true, unrecognized: false };
  const exact = VISIBLE_ROLES.find((r) => r.toLowerCase() === clean.toLowerCase());
  if (exact) return { role: exact, changed: exact !== clean, unrecognized: false };

  const low = clean.toLowerCase().replace(/[^a-z0-9]/g, "");
  const aliasMap: Array<[string[], AppRole]> = [
    [["owner", "proprietor", "director"], "Owner"],
    [["admin", "administrator", "super", "manageradmin"], "Admin"],
    [["smgm", "sm", "gm", "salesmanager", "generalmanager", "showroommanager"], "SM / GM"],
    [["accounts", "account", "accountant", "acc", "finance", "billing", "cashier"], "Accounts"],
    [["salesexecutive", "salesexec", "sales", "se", "executive", "exec", "dse"], "Sales Executive"],
    [["backoffice", "bo", "rto", "documentation", "docs", "clerk", "backend"], "Back Office"],
    [["pdihsrp", "pdihsrpstaff", "pdi", "hsrp", "delivery", "mechanic", "workshop"], "PDI / HSRP Staff"],
  ];
  for (const [keys, target] of aliasMap) {
    if (keys.some((k) => low === k || low.includes(k))) {
      return { role: target, changed: true, unrecognized: false };
    }
  }
  return { role: "Sales Executive", changed: true, unrecognized: true };
}

function smartNormalizeBranch(
  raw: string | undefined,
  knownBranches: string[]
): { branch: string; changed: boolean; unrecognized: boolean } {
  const clean = (raw || "").trim();
  if (!clean) return { branch: "All Branches", changed: true, unrecognized: false };
  const low = clean.toLowerCase();
  if (low === "all" || low === "all branches" || low === "ho" || low === "head office") {
    return { branch: "All Branches", changed: clean !== "All Branches", unrecognized: false };
  }
  const exact = knownBranches.find((b) => b.toLowerCase() === low);
  if (exact) return { branch: exact, changed: exact !== clean, unrecognized: false };

  const partial = knownBranches.find(
    (b) => b.toLowerCase().includes(low) || low.includes(b.toLowerCase())
  );
  if (partial) return { branch: partial, changed: true, unrecognized: false };

  return { branch: clean, changed: false, unrecognized: false }; // allow free text per user rule
}

function normalizeActive(raw?: string | boolean): boolean {
  if (typeof raw === "boolean") return raw;
  const low = String(raw ?? "yes").trim().toLowerCase();
  if (["no", "n", "false", "0", "inactive", "disabled", "off"].includes(low)) return false;
  return true;
}

function nameTokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z\s]/g, "")
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}

function isSimilarName(a: string, b: string): boolean {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || !cleanB) return false;
  if (cleanA === cleanB) return true;
  const ta = nameTokens(cleanA);
  const tb = nameTokens(cleanB);
  if (ta.size === 0 || tb.size === 0) return false;
  let overlap = 0;
  for (const t of ta) if (tb.has(t)) overlap++;
  const ratio = overlap / Math.min(ta.size, tb.size);
  return ratio >= 0.8 && overlap >= 2;
}

function computeDiffs(existing: StoredUserRecord, incoming: {
  name: string;
  email?: string;
  role: AppRole;
  branch: string;
  department?: string;
  active: boolean;
  notes?: string;
}): FieldDiff[] {
  const diffs: FieldDiff[] = [];
  if (existing.name.trim() !== incoming.name.trim()) {
    diffs.push({ field: "Name", existingValue: existing.name, excelValue: incoming.name });
  }
  if ((existing.email || "").trim().toLowerCase() !== (incoming.email || "").trim().toLowerCase()) {
    diffs.push({
      field: "Email",
      existingValue: existing.email || "—",
      excelValue: incoming.email || "—",
    });
  }
  if (existing.role !== incoming.role) {
    diffs.push({ field: "Role", existingValue: existing.role, excelValue: incoming.role });
  }
  if ((existing.branch || "").trim() !== incoming.branch.trim()) {
    diffs.push({ field: "Branch", existingValue: existing.branch, excelValue: incoming.branch });
  }
  if ((existing.department || "").trim() !== (incoming.department || "").trim()) {
    diffs.push({
      field: "Department",
      existingValue: existing.department || "—",
      excelValue: incoming.department || "—",
    });
  }
  if (existing.active !== incoming.active) {
    diffs.push({
      field: "Status",
      existingValue: existing.active ? "Active" : "Disabled",
      excelValue: incoming.active ? "Active" : "Disabled",
    });
  }
  if ((incoming.notes || "").trim() && (existing.notes || "").trim() !== (incoming.notes || "").trim()) {
    diffs.push({
      field: "Notes",
      existingValue: existing.notes || "—",
      excelValue: incoming.notes || "—",
    });
  }
  return diffs;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { rows?: RawImportRow[] };
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (rows.length === 0) {
      return NextResponse.json({ ok: false, error: "No rows provided for analysis." }, { status: 400 });
    }

    const [existingUsers, branchRes] = await Promise.all([
      readStoredUsers(),
      listV2Branches().catch(() => ({ branches: {} })),
    ]);

    const branchList = Object.values(
      (branchRes as { branches?: Record<string, { name?: string; active?: boolean }> }).branches || {}
    );
    const knownBranches = Array.from(
      new Set([
        "All Branches",
        ...branchList
          .filter((b): b is { name: string; active?: boolean } => Boolean(b && b.active !== false && b.name))
          .map((b) => b.name),
      ])
    );

    const existingByPhone = new Map(existingUsers.map((u) => [u.phone, u]));
    const existingOwner = existingUsers.find((u) => u.role === "Owner");
    const seenPhonesInFile = new Map<string, number>();
    let ownerQueuedInFile = false;

    const analyzed: AnalyzedUserRow[] = [];
    const insights: string[] = [];
    let normalizedCount = 0;
    let similarNameCount = 0;
    let diffUserCount = 0;

    for (const raw of rows) {
      const name = String(raw.name || "").trim();
      const phone = normalizePhone10(String(raw.phone || ""));
      const email = String(raw.email || "").trim() || undefined;
      const department = String(raw.department || "").trim() || undefined;
      const notes = String(raw.notes || "").trim() || undefined;
      const active = normalizeActive(raw.active);

      const roleNorm = smartNormalizeRole(raw.role);
      const branchNorm = smartNormalizeBranch(raw.branch, knownBranches);

      const autoNormalized: string[] = [];
      const issues: string[] = [];
      const warnings: string[] = [];

      if (roleNorm.changed && raw.role && !roleNorm.unrecognized) {
        autoNormalized.push(`Role: "${raw.role}" → "${roleNorm.role}"`);
      }
      if (branchNorm.changed && raw.branch) {
        autoNormalized.push(`Branch: "${raw.branch}" → "${branchNorm.branch}"`);
      }
      if (autoNormalized.length > 0) normalizedCount++;

      if (!name) issues.push("Missing full name.");
      if (phone.length !== 10) issues.push(`Invalid mobile "${raw.phone || ""}" (need 10 digits).`);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        warnings.push(`Email "${email}" looks unusual.`);
      }
      if (roleNorm.unrecognized) {
        warnings.push(`Unrecognized role "${raw.role}" — defaulted to "Sales Executive".`);
      }

      if (issues.length > 0) {
        analyzed.push({
          rowNumber: raw.rowNumber,
          status: "invalid",
          name: name || "(Blank Name)",
          phone: phone || String(raw.phone || ""),
          email,
          role: roleNorm.role,
          rawRole: raw.role,
          branch: branchNorm.branch,
          rawBranch: raw.branch,
          department,
          active,
          notes,
          autoNormalized,
          issues,
          warnings,
          diffs: [],
        });
        continue;
      }

      // Check duplicate inside the uploaded Excel file
      const firstRow = seenPhonesInFile.get(phone);
      if (firstRow !== undefined) {
        analyzed.push({
          rowNumber: raw.rowNumber,
          status: "duplicate_in_file",
          name,
          phone,
          email,
          role: roleNorm.role,
          rawRole: raw.role,
          branch: branchNorm.branch,
          rawBranch: raw.branch,
          department,
          active,
          notes,
          autoNormalized,
          issues: [`Duplicate mobile in uploaded sheet (already seen on Excel row ${firstRow}).`],
          warnings,
          diffs: [],
        });
        continue;
      }
      seenPhonesInFile.set(phone, raw.rowNumber);

      // Check existing user in database (NEVER overwrite in bulk!)
      const existing = existingByPhone.get(phone);
      if (existing) {
        const diffs = computeDiffs(existing, {
          name,
          email,
          role: roleNorm.role,
          branch: branchNorm.branch,
          department,
          active,
          notes,
        });
        if (diffs.length > 0) diffUserCount++;
        analyzed.push({
          rowNumber: raw.rowNumber,
          status: "existing",
          name,
          phone,
          email,
          role: roleNorm.role,
          rawRole: raw.role,
          branch: branchNorm.branch,
          rawBranch: raw.branch,
          department,
          active,
          notes,
          autoNormalized,
          issues: [],
          warnings:
            diffs.length > 0
              ? [`${diffs.length} field${diffs.length > 1 ? "s differ" : " differs"} from DB — edit individually if you want to update.`]
              : ["Matches existing record identically."],
          existingUser: {
            id: existing.id,
            name: existing.name,
            phone: existing.phone,
            role: existing.role,
            branch: existing.branch,
            active: existing.active,
          },
          diffs,
        });
        continue;
      }

      // Enforce single Owner rule on new rows
      if (roleNorm.role === "Owner") {
        if (existingOwner) {
          analyzed.push({
            rowNumber: raw.rowNumber,
            status: "invalid",
            name,
            phone,
            email,
            role: roleNorm.role,
            rawRole: raw.role,
            branch: branchNorm.branch,
            rawBranch: raw.branch,
            department,
            active,
            notes,
            autoNormalized,
            issues: [`Only one Owner is allowed (${existingOwner.name} is already Owner).`],
            warnings,
            diffs: [],
          });
          continue;
        }
        if (ownerQueuedInFile) {
          analyzed.push({
            rowNumber: raw.rowNumber,
            status: "invalid",
            name,
            phone,
            email,
            role: roleNorm.role,
            rawRole: raw.role,
            branch: branchNorm.branch,
            rawBranch: raw.branch,
            department,
            active,
            notes,
            autoNormalized,
            issues: ["Only one Owner row can be created in the system."],
            warnings,
            diffs: [],
          });
          continue;
        }
        ownerQueuedInFile = true;
      }

      // Smart warning: check if name looks very similar to an existing user with a different phone
      const nameMatch = existingUsers.find((u) => isSimilarName(u.name, name));
      if (nameMatch) {
        similarNameCount++;
        warnings.push(
          `Similar name to existing user "${nameMatch.name}" (${nameMatch.phone}). Verify this is a different person.`
        );
      }

      analyzed.push({
        rowNumber: raw.rowNumber,
        status: "new",
        name,
        phone,
        email,
        role: roleNorm.role,
        rawRole: raw.role,
        branch: branchNorm.branch,
        rawBranch: raw.branch,
        department,
        active,
        notes,
        autoNormalized,
        issues: [],
        warnings,
        diffs: [],
      });
    }

    const counts = {
      total: analyzed.length,
      new: analyzed.filter((r) => r.status === "new").length,
      existing: analyzed.filter((r) => r.status === "existing").length,
      duplicates: analyzed.filter((r) => r.status === "duplicate_in_file").length,
      invalid: analyzed.filter((r) => r.status === "invalid").length,
      withDiffs: diffUserCount,
    };

    if (counts.new > 0) {
      insights.push(`${counts.new} new employee${counts.new > 1 ? "s" : ""} will be created with default password = their 10-digit mobile number.`);
    }
    if (counts.existing > 0) {
      insights.push(
        `${counts.existing} existing user${counts.existing > 1 ? "s" : ""} (${counts.withDiffs} with changes in Excel) are strictly protected and will be skipped. Edit them individually in the Users list.`
      );
    }
    if (counts.duplicates > 0) {
      insights.push(`${counts.duplicates} duplicate mobile row${counts.duplicates > 1 ? "s" : ""} inside the Excel sheet will be ignored.`);
    }
    if (counts.invalid > 0) {
      insights.push(`${counts.invalid} row${counts.invalid > 1 ? "s" : ""} have errors (missing name, invalid mobile, or duplicate Owner) and cannot be imported.`);
    }
    if (normalizedCount > 0) {
      insights.push(`Smart cleanup auto-matched Role or Branch names on ${normalizedCount} row${normalizedCount > 1 ? "s" : ""}.`);
    }
    if (similarNameCount > 0) {
      insights.push(`Heads up: ${similarNameCount} new row${similarNameCount > 1 ? "s share" : " shares"} a similar name with an existing staff member.`);
    }

    const headline =
      counts.new === 0
        ? `Analyzed ${counts.total} row${counts.total > 1 ? "s" : ""} — no new users to add (${counts.existing} existing protected, ${counts.duplicates + counts.invalid} skipped/invalid).`
        : `Analyzed ${counts.total} row${counts.total > 1 ? "s" : ""}: ${counts.new} ready to add, ${counts.existing} existing protected, ${counts.duplicates + counts.invalid} to skip.`;

    return NextResponse.json({
      ok: true,
      summary: {
        headline,
        counts,
        insights,
      },
      rows: analyzed,
      knownBranches,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not analyze uploaded Excel data." }, { status: 500 });
  }
}
