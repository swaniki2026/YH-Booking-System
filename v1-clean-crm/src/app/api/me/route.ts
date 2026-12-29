import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";

export async function GET() {
  const profile = await getProfile();
  if (!profile) return NextResponse.json({ role: null, groups: [] }, { status: 401 });
  return NextResponse.json({ role: profile.role, groups: profile.groups });
}
