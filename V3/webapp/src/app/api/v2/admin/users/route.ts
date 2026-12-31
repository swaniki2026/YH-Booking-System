import { NextRequest, NextResponse } from "next/server";
import {
  canViewerDeleteUser,
  makePasswordPair,
  normalizeAppRole,
  normalizePhone10,
  readStoredUsers,
  toPublicUser,
  writeStoredUsers,
  type AppRole,
  type StoredUserRecord,
} from "@/lib/access-control";
import { resolveCaller } from "@/lib/session-server";

export async function GET() {
  const users = await readStoredUsers();
  return NextResponse.json({ ok: true, users: users.map(toPublicUser) });
}

interface IncomingUserInput {
  id?: string;
  name?: string;
  phone?: string;
  email?: string;
  role?: string;
  branch?: string;
  department?: string;
  extras?: string[];
  active?: boolean;
  notes?: string;
}

function upsertOne(
  users: StoredUserRecord[],
  input: IncomingUserInput,
  caller: { role: string; isSuperAdmin: boolean }
): { ok: boolean; error?: string; action?: "created" | "updated" } {
  const phone = normalizePhone10(input.phone);
  const name = (input.name || "").trim();
  if (phone.length !== 10 || !name) {
    return { ok: false, error: "Name and 10-digit mobile number are required." };
  }
  const role: AppRole = normalizeAppRole(input.role);
  const now = new Date().toISOString();

  const existingIdx = users.findIndex((u) => (input.id && u.id === input.id) || u.phone === phone);
  if (existingIdx >= 0) {
    const target = users[existingIdx];
    // Admins cannot modify Owner
    if (target.role === "Owner" && caller.role === "Admin" && !caller.isSuperAdmin) {
      return { ok: false, error: "Admin cannot modify the Owner account." };
    }
    // Enforce single Owner
    if (role === "Owner" && target.role !== "Owner") {
      const otherOwner = users.find((u) => u.role === "Owner" && u.id !== target.id);
      if (otherOwner) {
        return { ok: false, error: `Only one Owner is allowed (${otherOwner.name}).` };
      }
    }
    users[existingIdx] = {
      ...target,
      name,
      phone,
      email: input.email?.trim() || target.email,
      role,
      branch: (input.branch || target.branch || "All Branches").trim(),
      department: input.department?.trim() || target.department,
      extras: Array.isArray(input.extras) ? input.extras : target.extras,
      active: typeof input.active === "boolean" ? input.active : target.active,
      notes: input.notes?.trim() ?? target.notes,
      updatedAt: now,
    };
    return { ok: true, action: "updated" };
  }

  // Enforce single Owner on create
  if (role === "Owner" && users.some((u) => u.role === "Owner")) {
    return { ok: false, error: "Only one Owner account is allowed." };
  }

  // Duplicate mobile protection
  if (users.some((u) => u.phone === phone)) {
    return { ok: false, error: `Mobile number ${phone} already exists.` };
  }

  const pair = makePasswordPair(phone); // Default password = 10-digit mobile number
  users.push({
    id: `usr-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    name,
    phone,
    email: input.email?.trim() || undefined,
    role,
    branch: (input.branch || "All Branches").trim(),
    department: input.department?.trim() || undefined,
    extras: Array.isArray(input.extras) ? input.extras : [],
    active: typeof input.active === "boolean" ? input.active : true,
    isDefaultPassword: true,
    passwordHash: pair.passwordHash,
    passwordEncrypted: pair.passwordEncrypted,
    createdAt: now,
    updatedAt: now,
    notes: input.notes?.trim() || undefined,
  });
  return { ok: true, action: "created" };
}

export async function POST(req: NextRequest) {
  try {
    const caller = resolveCaller(req);
    const body = (await req.json()) as {
      user?: IncomingUserInput;
      bulk?: IncomingUserInput[];
    };
    const users = await readStoredUsers();

    if (Array.isArray(body.bulk)) {
      let created = 0;
      let skipped = 0;
      const errors: string[] = [];
      const existingPhones = new Set(users.map((u) => u.phone));
      for (const row of body.bulk) {
        const phone = normalizePhone10(row.phone);
        if (existingPhones.has(phone)) {
          // Strict policy: bulk upload NEVER overwrites existing records.
          skipped++;
          continue;
        }
        const res = upsertOne(users, { ...row, id: undefined }, caller);
        if (!res.ok) errors.push(`${row.name || row.phone || "Row"}: ${res.error}`);
        else if (res.action === "created") {
          created++;
          existingPhones.add(phone);
        }
      }
      await writeStoredUsers(users);
      return NextResponse.json({
        ok: true,
        created,
        updated: 0,
        skipped,
        errors,
        users: users.map(toPublicUser),
      });
    }

    if (!body.user) {
      return NextResponse.json({ ok: false, error: "Missing user payload." }, { status: 400 });
    }
    const res = upsertOne(users, body.user, caller);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 409 });
    }
    await writeStoredUsers(users);
    return NextResponse.json({ ok: true, action: res.action, users: users.map(toPublicUser) });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not save user." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const caller = resolveCaller(req);
    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ ok: false, error: "Missing user id." }, { status: 400 });
    }
    const users = await readStoredUsers();
    const target = users.find((u) => u.id === id);
    if (!target) {
      return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });
    }
    if (!canViewerDeleteUser(caller.role, caller.isSuperAdmin, target.role)) {
      return NextResponse.json(
        { ok: false, error: "Only Owner can delete employees or Admins." },
        { status: 403 }
      );
    }
    const next = users.filter((u) => u.id !== id);
    await writeStoredUsers(next);
    return NextResponse.json({ ok: true, users: next.map(toPublicUser) });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not delete user." }, { status: 500 });
  }
}
